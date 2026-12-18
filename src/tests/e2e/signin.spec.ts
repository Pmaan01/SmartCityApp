import { test, expect } from "@playwright/test";

// Run all tests in this file WITHOUT any saved auth cookies
test.use({ storageState: { cookies: [], origins: [] } });

test("redirects unauthenticated user from /dashboard to sign-in page", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/auth\/signin/, { timeout: 10000 });
});

test("redirects unauthenticated user from /report to sign-in page", async ({ page }) => {
  await page.goto("/report");
  await expect(page).toHaveURL(/\/auth\/signin/, { timeout: 10000 });
});

test("redirects unauthenticated user from /profile to sign-in page", async ({ page }) => {
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/auth\/signin/, { timeout: 10000 });
});

test("sign-in page shows Google sign-in option", async ({ page }) => {
  await page.goto("/auth/signin");
  await expect(page.getByRole("button", { name: /Google/i })).toBeVisible({ timeout: 10000 });
});
