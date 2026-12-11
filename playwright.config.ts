import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

/**
 * E2E runs the real app against the dedicated TEST database (never the dev
 * one) on its own port, so it can't collide with `pnpm dev` on :3000. Tests
 * reset the bookable window before each run, so they run one at a time.
 */
const PORT = 3100;
const testDatabaseUrl = process.env["TEST_DATABASE_URL"];
if (!testDatabaseUrl) throw new Error("TEST_DATABASE_URL must be set for E2E tests.");

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `pnpm exec next dev --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: { DATABASE_URL: testDatabaseUrl },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
