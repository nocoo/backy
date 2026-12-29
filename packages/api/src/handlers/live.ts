import { json, type HandlerResponse } from "../http/response";
import type { RuntimeContext } from "../runtime";

const LIVE_TIMEOUT_MS = 2_000;

interface DependencyStatus {
  status: "up" | "down";
  latency_ms: number;
}

export interface LiveCheckContext {
  db?: RuntimeContext["db"] | null | undefined;
  r2?: RuntimeContext["r2"] | null | undefined;
  env: RuntimeContext["env"];
  info: RuntimeContext["info"];
}

// Limits handler wait time against a shared deadline; does not cancel in-flight D1 queries.
async function withDeadline<T>(promise: Promise<T>, deadline: number): Promise<T> {
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw new Error("live_timeout");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("live_timeout")), remaining);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function liveCheckHandler(
  ctx: LiveCheckContext,
  timeoutMs = LIVE_TIMEOUT_MS,
): Promise<HandlerResponse> {
  const timestamp = new Date().toISOString();
  const deadline = Date.now() + timeoutMs;
  const checks: { db: "ok" | "error"; r2: "ok" | "error" } = {
    db: "error",
    r2: "error",
  };

  let d1: DependencyStatus;
  if (!ctx.db) {
    d1 = { status: "down", latency_ms: 0 };
    console.error("live_check_missing_binding", "DB");
  } else {
    const start = performance.now();
    try {
      const result = await withDeadline(ctx.db.query<{ ok?: number }>("SELECT 1 AS ok"), deadline);
      if (result.results[0]?.ok !== 1) throw new Error("unexpected_result");
      d1 = { status: "up", latency_ms: Math.round(performance.now() - start) };
      checks.db = "ok";
    } catch (err) {
      d1 = { status: "down", latency_ms: Math.round(performance.now() - start) };
      console.error("live_check_db_failed", err instanceof Error ? err.message : String(err));
    }
  }

  let r2: DependencyStatus;
  if (!ctx.r2) {
    r2 = { status: "down", latency_ms: 0 };
    console.error("live_check_missing_binding", "R2");
  } else {
    r2 = { status: "up", latency_ms: 0 };
    checks.r2 = "ok";
  }

  const healthy = checks.db === "ok" && checks.r2 === "ok";
  const uptime = ctx.info.uptimeSeconds();
  const body = {
    status: healthy ? "ok" : "down",
    version: ctx.env.NEXT_PUBLIC_APP_VERSION ?? "unknown",
    timestamp,
    uptime_s: uptime ?? 0,
    checks,
    dependencies: { d1, r2 },
  };

  return json(healthy ? 200 : 503, body, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "x-robots-tag": "noindex",
  });
}
