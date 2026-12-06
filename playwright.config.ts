import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against the four local sites, the API and a scripted model router.
 *
 * Start the stack first (see README, "End-to-end tests"):
 *   node tests/e2e/mock-router.mjs
 *   LLM_ROUTER_URL=http://127.0.0.1:8787/v1 pnpm dev
 * The config also starts both when they are not already running.
 */
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 30_000 },
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node tests/e2e/mock-router.mjs",
      url: "http://127.0.0.1:8787/__requests",
      reuseExistingServer: true,
    },
    {
      command: "node scripts/dev.mjs",
      url: "http://127.0.0.1:3003/agent-manifest.json",
      reuseExistingServer: true,
      timeout: 180_000,
      env: { LLM_ROUTER_URL: "http://127.0.0.1:8787/v1", BYOK_ROUTER_URL: "http://127.0.0.1:8787/byok/v1" },
    },
  ],
});
