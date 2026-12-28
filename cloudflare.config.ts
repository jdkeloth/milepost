import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "milepost",
    entrypoint: "./src/worker/index.ts",
    compatibilityDate: "2026-12-28",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*", "/.well-known/*"],
    },
    observability: {
      enabled: true,
      logs: {
        enabled: true,
        headSamplingRate: 1,
      },
      traces: {
        enabled: true,
        headSamplingRate: 1,
      },
    },
    env: {
      DB: bindings.d1({
        id: "3c9b0cb6-c8c6-4d22-890e-735f76cac8fb",
        name: "milepost-db",
      }),
      AI: bindings.ai(),
      MERIDIAN: bindings.worker({
        worker: "clappstudios-meridian",
      }),
    },
  },
});
