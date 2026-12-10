import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig, type Plugin } from "vite";

const persistDir = process.env.BACKY_PERSIST_DIR;

// @aws-sdk/client-s3 declares a package.json "browser" object remap for
// ./dist-es/runtimeConfig -> ./dist-es/runtimeConfig.browser, which Vite 8's
// workerd/ssr resolver does not apply automatically.
function awsSdkBrowserRuntimeConfig(): Plugin {
  return {
    name: "aws-sdk-browser-runtime-config",
    enforce: "pre",
    resolveId(source, importer) {
      if (
        (source === "./runtimeConfig" || source === "./runtimeConfig.js") &&
        importer?.includes("@aws-sdk/client-s3/dist-es/")
      ) {
        return importer.replace(/\/[^/]+$/, "/runtimeConfig.browser.js");
      }
      return null;
    },
  };
}

export default defineConfig({
  publicDir: "static",
  environments: {
    ssr: {
      optimizeDeps: {
        rolldownOptions: {
          plugins: [awsSdkBrowserRuntimeConfig()],
        },
      },
    },
  },
  plugins: [
    awsSdkBrowserRuntimeConfig(),
    cloudflare({
      persistState: persistDir ? { path: persistDir } : true,
    }),
  ],
});
