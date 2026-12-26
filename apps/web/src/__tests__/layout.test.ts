import { describe, expect, test } from "bun:test";
import { getAvatarColor } from "../components/layout/sidebar";
import { APP_VERSION } from "../lib/version";

// Surface "X is a function component" assertions removed: TS already
// enforces export shape; the imports of AppShell / Sidebar / Breadcrumbs
// / ThemeToggle / SidebarProvider / useSidebar /
// useIsMobile dragged in radix-ui + lucide for zero behavioral coverage.
// Layout rendering belongs in L3 (BDD/Playwright).

describe("getAvatarColor", () => {
  test("returns a stable color for the same name", () => {
    expect(getAvatarColor("alice")).toBe(getAvatarColor("alice"));
  });

  test("returns one of the AVATAR_COLORS palette values", () => {
    const palette = new Set([
      "bg-basalt-tag-danger text-basalt-tag-danger-foreground",
      "bg-basalt-tag-warning text-basalt-tag-warning-foreground",
      "bg-basalt-tag-amber text-basalt-tag-amber-foreground",
      "bg-basalt-tag-success text-basalt-tag-success-foreground",
      "bg-basalt-tag-teal text-basalt-tag-teal-foreground",
      "bg-basalt-tag-info text-basalt-tag-info-foreground",
      "bg-basalt-tag-blue text-basalt-tag-blue-foreground",
      "bg-basalt-tag-slate text-basalt-tag-slate-foreground",
      "bg-basalt-tag-violet text-basalt-tag-violet-foreground",
      "bg-basalt-tag-rose text-basalt-tag-rose-foreground",
    ]);
    for (const name of ["a", "bb", "longer-name", "你好", ""]) {
      expect(palette.has(getAvatarColor(name))).toBe(true);
    }
  });

  test("empty input maps to first palette slot deterministically", () => {
    expect(getAvatarColor("")).toBe("bg-basalt-tag-danger text-basalt-tag-danger-foreground");
  });
});

describe("APP_VERSION", () => {
  test("matches semver shape", () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+/);
  });
});
