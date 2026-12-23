import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./src/tests/e2e",
  fullyParallel: false,
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "setup",
      testMatch: "**/global.setup.ts",
    },
    {
      name: "chromium",
      testIgnore: "**/mobile.spec.ts",
      use: {
        ...devices["Desktop Chrome"],
        storageState: "src/tests/e2e/auth.json",
      },
      dependencies: ["setup"],
    },
    {
      name: "mobile",
      testMatch: "**/mobile.spec.ts",
      use: {
        viewport: { width: 390, height: 844 },
        storageState: "src/tests/e2e/auth.json",
      },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
