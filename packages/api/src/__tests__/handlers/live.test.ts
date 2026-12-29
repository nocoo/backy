import { beforeEach, describe, expect, spyOn, test } from "bun:test";
import { makeMockCtx, makeMockD1, makeMockR2, makeMockInfo } from "../helpers";
import { liveCheckHandler } from "../../handlers/live";

describe("live handler", () => {
  let db: ReturnType<typeof makeMockD1>;
  let r2: ReturnType<typeof makeMockR2>;

  beforeEach(() => {
    db = makeMockD1(async () => ({ results: [{ ok: 1 }] }));
    r2 = makeMockR2();
  });

  test("returns 200 with required headers and no success logs when healthy", async () => {
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const infoSpy = spyOn(console, "info").mockImplementation(() => {});
    try {
      const r = await liveCheckHandler(makeMockCtx({ db, r2 }));
      expect(r.status).toBe(200);
      expect(r.kind).toBe("json");
      expect(r.headers).toEqual({
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
        "x-robots-tag": "noindex",
      });
      expect((r as { body: unknown }).body).toEqual({
        status: "ok",
        version: expect.any(String),
        timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        uptime_s: expect.any(Number),
        checks: { db: "ok", r2: "ok" },
        dependencies: {
          d1: { status: "up", latency_ms: expect.any(Number) },
          r2: { status: "up", latency_ms: 0 },
        },
      });
      expect(logSpy).not.toHaveBeenCalled();
      expect(infoSpy).not.toHaveBeenCalled();
    } finally {
      logSpy.mockRestore();
      infoSpy.mockRestore();
    }
  });

  test("returns 503 down without leaking raw error when D1 throws", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      db = makeMockD1(async () => {
        throw new Error("secret db detail");
      });

      const r = await liveCheckHandler(makeMockCtx({ db, r2 }));
      expect(r.status).toBe(503);
      expect(r.kind).toBe("json");
      const body = (r as { body: Record<string, unknown> }).body;
      expect(body).toMatchObject({
        status: "down",
        checks: { db: "error", r2: "ok" },
        dependencies: {
          d1: { status: "down" },
          r2: { status: "up" },
        },
      });
      expect(JSON.stringify(body)).not.toContain("secret db detail");
      expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "secret db detail");
    } finally {
      errSpy.mockRestore();
    }
  });

  test("returns 503 when D1 binding is missing", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      const ctx = makeMockCtx({ db, r2 });
      const r = await liveCheckHandler({ ...ctx, db: undefined });
      expect(r.status).toBe(503);
      expect(r.kind).toBe("json");
      expect((r as { body: unknown }).body).toMatchObject({
        status: "down",
        checks: { db: "error", r2: "ok" },
        dependencies: {
          d1: { status: "down", latency_ms: 0 },
          r2: { status: "up", latency_ms: 0 },
        },
      });
      expect(errSpy).toHaveBeenCalledWith("live_check_missing_binding", "DB");
    } finally {
      errSpy.mockRestore();
    }
  });

  test("returns 503 when R2 binding is missing", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      const ctx = makeMockCtx({ db, r2 });
      const r = await liveCheckHandler({ ...ctx, r2: undefined });
      expect(r.status).toBe(503);
      expect(r.kind).toBe("json");
      expect((r as { body: unknown }).body).toMatchObject({
        status: "down",
        checks: { db: "ok", r2: "error" },
        dependencies: {
          d1: { status: "up" },
          r2: { status: "down", latency_ms: 0 },
        },
      });
      expect(errSpy).toHaveBeenCalledWith("live_check_missing_binding", "R2");
    } finally {
      errSpy.mockRestore();
    }
  });

  test("returns 503 when D1 returns unexpected result", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      db = makeMockD1(async () => ({ results: [{ ok: 0 }] }));
      const r = await liveCheckHandler(makeMockCtx({ db, r2 }));
      expect(r.status).toBe(503);
      expect((r as { body: unknown }).body).toMatchObject({
        status: "down",
        checks: { db: "error", r2: "ok" },
      });
      expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "unexpected_result");
    } finally {
      errSpy.mockRestore();
    }
  });

  test("returns 503 on non-Error D1 throw without leaking detail", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      db = makeMockD1(async () => {
        throw "raw";
      });

      const r = await liveCheckHandler(makeMockCtx({ db, r2 }));
      expect(r.status).toBe(503);
      expect(r.kind).toBe("json");
      expect(JSON.stringify((r as { body: unknown }).body)).not.toContain("raw");
      expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "raw");
    } finally {
      errSpy.mockRestore();
    }
  });

  test("returns 503 when D1 query exceeds shared deadline", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      db = makeMockD1(() => new Promise(() => {}));
      const r = await liveCheckHandler(makeMockCtx({ db, r2 }), 20);
      expect(r.status).toBe(503);
      expect((r as { body: unknown }).body).toMatchObject({
        status: "down",
        checks: { db: "error", r2: "ok" },
      });
      expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "live_timeout");
    } finally {
      errSpy.mockRestore();
    }
  });

  test("returns 503 immediately when deadline is non-positive", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      const r = await liveCheckHandler(makeMockCtx({ db, r2 }), 0);
      expect(r.status).toBe(503);
      expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "live_timeout");
    } finally {
      errSpy.mockRestore();
    }
  });

  test("uptime_s falls back to 0 when uptimeSeconds returns null", async () => {
    const ctx = makeMockCtx({ db, r2, info: makeMockInfo(null) });
    const r = await liveCheckHandler(ctx);
    expect(r.kind).toBe("json");
    if (r.kind === "json") {
      const body = r.body as { uptime_s: number };
      expect(body.uptime_s).toBe(0);
    }
  });
});
