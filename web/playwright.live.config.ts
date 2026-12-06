import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/live",
  timeout: 120000,
  expect: { timeout: 30000 },
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "live-report" }]],
  outputDir: "live-results",
  use: { ...devices["Pixel 7"], browserName: "chromium", baseURL: "http://127.0.0.1:3100", trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    timeout: 120000,
    env: { NEXT_PUBLIC_API_MODE: "live", NEXT_PUBLIC_API_BASE_URL: "http://127.0.0.1:8000/api/v1" },
  },
});
