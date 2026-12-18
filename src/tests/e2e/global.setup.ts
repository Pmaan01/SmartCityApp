import { test as setup, expect } from "@playwright/test";
import path from "path";

const AUTH_FILE = path.join(__dirname, "auth.json");

setup("create authenticated session for test user", async ({ page }) => {
  // Calls the dev-only route that creates a real DB session and sets the session cookie
  await page.goto("/api/test-auth");
  // The route redirects to /dashboard on success
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });
  // Save cookies to auth.json so other tests can reuse the session
  await page.context().storageState({ path: AUTH_FILE });
});
