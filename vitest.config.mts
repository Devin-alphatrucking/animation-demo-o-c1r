import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: ["./tests/global-setup.ts"],
    env: { DATABASE_URL: "file:./test.db", WEBSITE_ENRICHMENT: "false", JUSTDIAL_LIVE_FETCH: "false" },
    fileParallelism: false,
    testTimeout: 60000,
  },
});
