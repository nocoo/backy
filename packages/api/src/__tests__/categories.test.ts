import { describe, expect, test, beforeEach, afterEach } from "bun:test";
import {
  listCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
} from "@backy/api/db/categories";
import { createRestD1Adapter } from "@backy/api/db/d1-rest-adapter";
import { mockFetch, d1Success } from "./helpers";

describe("categories", () => {
  let originalFetch: typeof globalThis.fetch;
  const makeDb = () =>
    createRestD1Adapter({
      D1_ACCOUNT_ID: "acc-test",
      D1_DATABASE_ID: "db-test",
      D1_API_TOKEN: "token-test",
    });

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("listCategories", () => {
    test("returns all categories ordered by sort_order and name", async () => {
      const mockData = [
        {
          id: "cat-1",
          name: "Backend",
          color: "#3b82f6",
          icon: "server",
          sort_order: 0,
          created_at: "2026-01-01T00:00:00.000Z",
          updated_at: "2026-01-01T00:00:00.000Z",
        },
        {
          id: "cat-2",
          name: "Frontend",
          color: "#ef4444",
          icon: "layout",
          sort_order: 1,
          created_at: "2026-01-02T00:00:00.000Z",
          updated_at: "2026-01-02T00:00:00.000Z",
        },
      ];

      let capturedBody = "";
      globalThis.fetch = mockFetch(async (_input, init) => {
        capturedBody = init?.body as string;
        return d1Success(mockData);
      });

      const result = await listCategories(makeDb());
      // Tightened: pin the full result array. listCategories should
      // pass through every column verbatim from D1; toHaveLength + 2
      // id-checks missed body / color / sort_order regressions.
      expect(result).toEqual(mockData);

      const body = JSON.parse(capturedBody);
      // Tightened: pin exact SQL string (no trailing whitespace, no
      // extra ORDER BY clauses). The single-arg listCategories takes
      // no params.
      expect(body.sql).toBe("SELECT * FROM categories ORDER BY sort_order ASC, name ASC");
      expect(body.params).toEqual([]);
    });

    test("returns empty array when no categories exist", async () => {
      globalThis.fetch = mockFetch(async () => d1Success([]));

      const result = await listCategories(makeDb());
      expect(result).toHaveLength(0);
      expect(result).toEqual([]);
    });
  });

  describe("getCategory", () => {
    test("returns a single category by ID", async () => {
      const mockCat = {
        id: "cat-42",
        name: "Infra",
        color: "#10b981",
        icon: "cloud",
        sort_order: 5,
        created_at: "2026-01-15T08:00:00.000Z",
        updated_at: "2026-01-15T08:00:00.000Z",
      };

      let capturedBody = "";
      globalThis.fetch = mockFetch(async (_input, init) => {
        capturedBody = init?.body as string;
        return d1Success([mockCat]);
      });

      const result = await getCategory(makeDb(), "cat-42");
      // Tightened: pin the entire row pass-through (was 4 individual
      // field checks). Catches sort_order/timestamp drift.
      expect(result).toEqual(mockCat);

      const body = JSON.parse(capturedBody);
      // Tightened: pin the full SQL string (was substring check) and
      // pin params as an exact array (was toContain — would pass even
      // if extra params were appended).
      expect(body.sql).toBe("SELECT * FROM categories WHERE id = ?");
      expect(body.params).toEqual(["cat-42"]);
    });

    test("returns undefined when category not found", async () => {
      globalThis.fetch = mockFetch(async () => d1Success([]));

      const result = await getCategory(makeDb(), "nonexistent");
      expect(result).toBeUndefined();
    });
  });

  describe("createCategory", () => {
    test("inserts a category with all fields", async () => {
      let capturedBody = "";
      globalThis.fetch = mockFetch(async (_input, init) => {
        capturedBody = init?.body as string;
        return d1Success();
      });

      const result = await createCategory(makeDb(), {
        name: "DevOps",
        color: "#f59e0b",
        icon: "wrench",
        sortOrder: 3,
      });

      expect(result.name).toBe("DevOps");
      expect(result.color).toBe("#f59e0b");
      expect(result.icon).toBe("wrench");
      expect(result.sort_order).toBe(3);
      // Tightened: match real shape rather than just truthy.
      // id is a 21-char nanoid; timestamps are ISO-8601 and identical
      // because createCategory derives both from a single `new Date()`.
      expect(result.id).toMatch(/^[A-Za-z0-9_-]{21}$/);
      expect(result.created_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(result.updated_at).toBe(result.created_at);

      const body = JSON.parse(capturedBody);
      // Tightened: pin the full SQL string (catches column-list drift)
      // and the full params array (id and timestamps come from the
      // result we already validated above, so we use the validated
      // values rather than re-asserting their format here).
      expect(body.sql).toBe(
        "INSERT INTO categories (id, name, color, icon, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      );
      expect(body.params).toEqual([
        result.id,
        "DevOps",
        "#f59e0b",
        "wrench",
        3,
        result.created_at,
        result.updated_at,
      ]);
    });

    test("uses default color (#6b7280) when not provided", async () => {
      let capturedBody = "";
      globalThis.fetch = mockFetch(async (_input, init) => {
        capturedBody = init?.body as string;
        return d1Success();
      });

      const result = await createCategory(makeDb(), { name: "Default Color" });
      expect(result.color).toBe("#6b7280");

      const body = JSON.parse(capturedBody);
      expect(body.params[2]).toBe("#6b7280");
    });

    test("uses default icon (folder) when not provided", async () => {
      let capturedBody = "";
      globalThis.fetch = mockFetch(async (_input, init) => {
        capturedBody = init?.body as string;
        return d1Success();
      });

      const result = await createCategory(makeDb(), { name: "Default Icon" });
      expect(result.icon).toBe("folder");

      const body = JSON.parse(capturedBody);
      expect(body.params[3]).toBe("folder");
    });

    test("uses default sortOrder (0) when not provided", async () => {
      let capturedBody = "";
      globalThis.fetch = mockFetch(async (_input, init) => {
        capturedBody = init?.body as string;
        return d1Success();
      });

      const result = await createCategory(makeDb(), { name: "Default Sort" });
      expect(result.sort_order).toBe(0);

      const body = JSON.parse(capturedBody);
      expect(body.params[4]).toBe(0);
    });

    test("returns a complete Category object", async () => {
      globalThis.fetch = mockFetch(async () => d1Success());

      const result = await createCategory(makeDb(), { name: "Complete" });
      expect(typeof result.id).toBe("string");
      // generateId() returns a 21-char URL-safe nanoid — lock the exact
      // shape so accidental id-shape regressions surface here.
      expect(result.id).toMatch(/^[A-Za-z0-9_-]{21}$/);
      expect(result.name).toBe("Complete");
      expect(result.color).toBe("#6b7280");
      expect(result.icon).toBe("folder");
      expect(result.sort_order).toBe(0);
      expect(result.created_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(result.updated_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(result.created_at).toBe(result.updated_at);
    });
  });

  describe("updateCategory", () => {
    test("updates all fields on an existing category", async () => {
      const existingCat = {
        id: "cat-up",
        name: "Old Name",
        color: "#000000",
        icon: "folder",
        sort_order: 0,
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z",
      };

      let callCount = 0;
      const capturedBodies: string[] = [];
      globalThis.fetch = mockFetch(async (_input, init) => {
        callCount++;
        capturedBodies.push(init?.body as string);
        if (callCount === 1) {
          // getCategory call
          return d1Success([existingCat]);
        }
        // UPDATE call
        return d1Success();
      });

      const result = await updateCategory(makeDb(), "cat-up", {
        name: "New Name",
        color: "#ff0000",
        icon: "star",
        sortOrder: 10,
      });

      // Tightened: removed redundant .toBeDefined() (the .toEqual
      // below already enforces non-undefined; .toBeDefined could
      // mask the case where result is null/missing fields).
      expect(result).toEqual({
        id: "cat-up",
        name: "New Name",
        color: "#ff0000",
        icon: "star",
        sort_order: 10,
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      });
      expect(result!.updated_at).not.toBe("2026-01-01T00:00:00.000Z");

      // Verify UPDATE SQL
      const updateBody = JSON.parse(capturedBodies[1]!);
      // Tightened: pin full SQL string + params array (was substring +
      // 5 toContain checks). Catches column-list drift and verifies
      // updated_at is forwarded as the same value the result carries.
      expect(updateBody.sql).toBe(
        "UPDATE categories SET name = ?, color = ?, icon = ?, sort_order = ?, updated_at = ? WHERE id = ?",
      );
      expect(updateBody.params).toEqual([
        "New Name",
        "#ff0000",
        "star",
        10,
        result!.updated_at,
        "cat-up",
      ]);
    });

    test("preserves existing fields when partially updating", async () => {
      const existingCat = {
        id: "cat-partial",
        name: "Keep Me",
        color: "#123456",
        icon: "heart",
        sort_order: 7,
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z",
      };

      let callCount = 0;
      globalThis.fetch = mockFetch(async () => {
        callCount++;
        if (callCount === 1) return d1Success([existingCat]);
        return d1Success();
      });

      // Only update name
      const result = await updateCategory(makeDb(), "cat-partial", {
        name: "Updated",
      });

      // Tightened: 4 single-field checks + .toBeDefined consolidated
      // into one toMatchObject. Asserts the partial update only changes
      // the requested field (name) and preserves the rest, AND that
      // updated_at is refreshed (any new ISO).
      expect(result).toMatchObject({
        id: "cat-partial",
        name: "Updated",
        color: "#123456",
        icon: "heart",
        sort_order: 7,
      });
      expect(result!.updated_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    test("preserves name when partial update omits it (covers data.name ?? existing.name fallback)", async () => {
      // Covers line 95 of categories.ts: `const name = data.name ?? existing.name`.
      // The previous partial-update test ALWAYS provided data.name, so
      // the ?? fallback was unreached. This test omits name and only
      // updates color, exercising the fallback to existing.name.
      const existingCat = {
        id: "cat-name-keep",
        name: "Original Name",
        color: "#000000",
        icon: "folder",
        sort_order: 0,
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z",
      };
      let callCount = 0;
      globalThis.fetch = mockFetch(async () => {
        callCount++;
        if (callCount === 1) return d1Success([existingCat]);
        return d1Success();
      });
      const result = await updateCategory(makeDb(), "cat-name-keep", {
        color: "#ff00ff",
      });
      expect(result).toMatchObject({
        id: "cat-name-keep",
        name: "Original Name", // preserved via ?? fallback
        color: "#ff00ff", // updated
      });
    });

    test("returns undefined when category does not exist", async () => {
      globalThis.fetch = mockFetch(async () => d1Success([]));

      const result = await updateCategory(makeDb(), "nonexistent", {
        name: "Nope",
      });
      expect(result).toBeUndefined();
    });
  });

  describe("deleteCategory", () => {
    test("deletes an existing category and returns true", async () => {
      const existingCat = {
        id: "cat-del",
        name: "To Delete",
        color: "#6b7280",
        icon: "folder",
        sort_order: 0,
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z",
      };

      let callCount = 0;
      let capturedDeleteBody = "";
      globalThis.fetch = mockFetch(async (_input, init) => {
        callCount++;
        if (callCount === 1) return d1Success([existingCat]);
        capturedDeleteBody = init?.body as string;
        return d1Success();
      });

      const result = await deleteCategory(makeDb(), "cat-del");
      expect(result).toBe(true);

      const body = JSON.parse(capturedDeleteBody);
      // Tightened: pin full SQL string + params array (was substring +
      // toContain). Catches column-spec drift and extra-param appending.
      expect(body.sql).toBe("DELETE FROM categories WHERE id = ?");
      expect(body.params).toEqual(["cat-del"]);
    });

    test("returns false when category does not exist", async () => {
      globalThis.fetch = mockFetch(async () => d1Success([]));

      const result = await deleteCategory(makeDb(), "nonexistent");
      expect(result).toBe(false);
    });
  });
});
