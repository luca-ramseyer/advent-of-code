import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Runs against the production build. ENABLE_DEV_RUNNER exposes /dev/runner for this test only.
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 400_000,
    reuseExistingServer: !process.env.CI,
    env: { ENABLE_DEV_RUNNER: "1", CONTENT_SOURCE: "local", AUTH_SECRET: "e2e-only-not-a-real-secret-0123456789abcdef" },
  },
});
