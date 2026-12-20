import { bindings, defineConfig, triggers } from "cf/config";

const ACCOUNT_ID = "d51a8fde361e4be31db17d8c56737c1f";

export default defineConfig((ctx) => {
  const isTest = ctx.mode === "test";

  return {
    accountId: ACCOUNT_ID,
    worker: {
      name: "backy",
      compatibilityDate: "2026-04-01",
      compatibilityFlags: ["nodejs_compat"],
      entrypoint: "src/index.ts",
      workersDev: false,
      previewUrls: false,
      assets: {
        notFoundHandling: "single-page-application",
        runWorkerFirst: ["/api/*"],
      },
      domains: ["backy.hexly.ai"],
      triggers: [
        triggers.scheduled({
          schedule: "0 * * * *",
        }),
      ],
      env: {
        ENVIRONMENT: bindings.text(isTest ? "test" : "production"),
        NEXT_PUBLIC_APP_VERSION: bindings.text("1.11.10"),
        CF_ACCESS_TEAM_DOMAIN: bindings.text("nocoo.cloudflareaccess.com"),
        CF_ACCESS_AUD: bindings.text(
          "677c4df5d98c379b766a18f6cff5d3a1162ae2e6c56aee835aa810a795e0d3d5",
        ),
        R2_ACCOUNT_ID: bindings.text(ACCOUNT_ID),
        R2_BUCKET_NAME: bindings.text("backy"),
        ...(isTest
          ? {
              E2E_SKIP_AUTH: bindings.text("true"),
              R2_ACCESS_KEY_ID: bindings.text("backy-local"),
              R2_SECRET_ACCESS_KEY: bindings.text("backy-local-secret"),
              R2_S3_ENDPOINT: bindings.text("http://127.0.0.1:17018/cdn-cgi/local/r2/s3"),
              R2_S3_SIGN_ENDPOINT: bindings.text("http://127.0.0.1:17018/cdn-cgi/local/r2/s3"),
            }
          : {}),
        DB: bindings.d1({
          name: "backy-db",
          id: "7ecc6581-6f0e-4e8c-8783-7e58b8676f93",
          dev: {
            remote: !isTest,
          },
        }),
        R2: bindings.r2({
          name: "backy",
          dev: {
            remote: !isTest,
            experimentalS3Credentials: {
              accessKeyId: "backy-local",
              secretAccessKey: "backy-local-secret",
            },
          },
        }),
        ASSETS: bindings.assets(),
      },
    },
  };
});
