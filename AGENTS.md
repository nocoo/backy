# Backy

Backup ingestion platform: Hono Worker API (`apps/worker/`), D1/R2 storage, shared logic (`packages/api/`), and Vite/React SPA (`apps/web/`, `@nocoo/basalt`).
Docs: [README](README.md) · [Docs Index](docs/README.md) · [Dev Guide](docs/10-development.md) · [Direct Upload](docs/09-large-file-direct-upload.md) · [Retrospective](Retrospective.md)

## Commands & Pitfalls

- `docs/01-design.md` and `docs/05-test-resource-isolation.md` are superseded; use [docs/10-development.md](docs/10-development.md). Never weaken gates.
- `bun install --frozen-lockfile` + `git config core.hooksPath .githooks` sets up zero-dep hooks; `bun run dev` starts Vite `7017` + Worker `7018` (`remote = true` bindings).
- Bun 1.5 native toolchain via `bunfig.toml`: `bun run check` runs `bun fmt --check --no-script`, `bun lint --no-script --max-warnings=0`, and `bun run typecheck` (`cf-typegen` + `bun check --no-script` across all 4 workspaces).
- `bun run test:e2e:api` (L3) and `bun run test:e2e:bdd` (L4) both bind `17018` — run sequentially; no prod creds (`bunx playwright install chromium` once).
- `bun run build` writes SPA to `apps/worker/static/`; `bun run gate:security` runs local G1/G2; `apps/cli/` is currently a placeholder.

## Invariants

- Auth: Dashboard uses Cloudflare Access JWT; webhooks/CLI use project tokens. `E2E_SKIP_AUTH` is restricted to guarded local test runners.
- API safety: Allowlist I/O, verify `x-forwarded-host` (`ALLOWED_HOSTS`), cap decompression, enforce [docs/09](docs/09-large-file-direct-upload.md) limits.
- Restore safety: Restoring returns the original file or a signed download URL; never silently import data into a caller's database.
- Version & secrets: Root `package.json` owns version (`v` prefix). Keep ignored secrets per workspace (`apps/worker/.dev.vars` has no template).
- Test isolation: Never hit prod or daily-dev D1/R2 despite `remote: true` in `apps/worker/cloudflare.config.ts`; never create remote `-test` resources.
- Testing & UI: Never `mock.module` D1/R2 modules (process-wide in Bun). Keep views thin, put logic in `packages/api/`, follow `system1-design-basalt`.
- Static assets: Vite builds `apps/worker/static/` with `emptyOutDir`; preserve `.gitignore` restore (`apps/web` build script) and build SPA before deploy.
- Release & CD: Prod deploys need authorization (`bun run release`); CD (`D1`–`D5` in [pipeline.yml](.github/workflows/pipeline.yml)) runs after `Z1: Gate`.
- CD pipeline: Reuses `B1` `apps/worker/static/` without rebuilding, runs incremental D1 migrations, deploys Worker, and verifies `/api/live`. For `/api/live` and monitoring setup, use `system1-live`.
- CD exclusivity: Never run a parallel `bun run worker:deploy` racing CD; deploy creds differ from Access JWT creds ([docs/10](docs/10-development.md)).

## Quality Exceptions

Follows `system1-quality` ([quality-slots.yml](.github/workflows/quality-slots.yml)); `quality / Z1: Gate` gates `D1`–`D5` CD on `main`.

- `L2 Runtime`: `N/A` (covered by `L3`/`L4`); `L4` (`SKIP_WEB_BUILD=1`) reuses `B1` `apps/worker/static/` and `P1` (`cf deploy --prebuilt --dry-run`) reuses `B1` `apps/worker/.cloudflare/output/`.
- `L1 Unit` enforces aggregate >=90% lines / >=90% functions via `base-ci` `bun-test` (`lcov_gate.ts`) with `source-globs`/`exclude-globs` on `src/**` (excludes TSX views, hooks, auth glue, DB/S3, CLI). Bun LCOV omits `BRF/BRH` branch records and ignores `/* v8 ignore */` comments (21 annotations across 5 `packages/api` files).
- `bun lint` lacks Biome's `css/*`, `html/*`, and `performance/noDelete` rules; `security.noSecrets` is covered by G1 `gitleaks`.
- `.githooks/pre-commit` runs `gitleaks git --staged`, `bun fmt --staged --no-script`, `bun lint --staged --no-script --max-warnings=0`, and an index snapshot running `typecheck`, `gate:routes`, `gate:pages`, and `test:coverage`; `.githooks/pre-push` runs `gate:deps`.

## Resources & Isolation

| Lane           | Endpoint / State                                     | Boundary                                                                         |
| -------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------- |
| Daily dev      | Vite `7017` (`backy.dev.hexly.ai`), Worker `7018`    | `cloudflare.config.ts` has `remote: true`; target dev resources only, never prod |
| API E2E (`L3`) | `127.0.0.1:17018`, `apps/worker/.cloudflare/e2e-api` | Local miniflare D1/R2 + local S3 direct-upload + `_test_marker`                  |
| BDD E2E (`L4`) | `127.0.0.1:17018`, `apps/worker/.cloudflare/e2e-bdd` | Local Playwright lane; shares `17018`, run sequentially with `L3`                |
| Prod           | `https://backy.hexly.ai` (`backy-db`, `backy` R2)    | Read-only checks unless release/deploy is authorized                             |

Required Worker harness (partial today): reject remote bindings/prod credential fallback, isolate persist dir, assert local test mode, and verify `_test_marker` before cleanup.
