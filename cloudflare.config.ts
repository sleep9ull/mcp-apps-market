import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "mcp-apps-market",
    compatibilityDate: "2026-11-29",
    entrypoint: "./worker/index.ts",
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
  },
});
