import { test, expect } from "@playwright/test";

const MOCK_PROFILE = {
  id: "user-1",
  name: "Playwright Test User",
  email: "playwright@test.local",
  image: null,
  phone: null,
  notificationEmail: true,
  notificationSms: false,
  createdAt: new Date(2025, 0, 1).toISOString(),
};

test.beforeEach(async ({ page }) => {
  await page.route("/api/profile", (route) => {
    if (route.request().method() === "GET") {
      route.fulfill({ json: MOCK_PROFILE });
    } else {
      route.fulfill({ json: { ...MOCK_PROFILE } });
    }
  });

  await page.route("/api/notifications", (route) =>
    route.fulfill({ json: { notifications: [], unreadCount: 0 } })
  );
});

test("profile page renders user name and email", async ({ page }) => {
  await page.goto("/profile");

  await expect(page.locator("text=Playwright Test User").first()).toBeVisible({ timeout: 8000 });
  await expect(page.locator("text=playwright@test.local").first()).toBeVisible();
});

test("name input is pre-filled with the user name", async ({ page }) => {
  await page.goto("/profile");

  const nameInput = page.locator("input[placeholder='Your full name']");
  await expect(nameInput).toHaveValue("Playwright Test User", { timeout: 8000 });
});

test("email input is disabled (managed by Google)", async ({ page }) => {
  await page.goto("/profile");

  const emailInput = page.locator("input[type='email']");
  await expect(emailInput).toBeDisabled({ timeout: 8000 });
});

test("email notification toggle starts enabled", async ({ page }) => {
  await page.goto("/profile");

  const emailToggle = page.locator("[role='switch']").filter({ hasText: "Email notifications" });
  await expect(emailToggle).toHaveAttribute("aria-checked", "true", { timeout: 8000 });
});

test("SMS toggle is disabled when phone is empty", async ({ page }) => {
  await page.goto("/profile");

  const smsToggle = page.locator("[role='switch']").filter({ hasText: "SMS notifications" });
  await expect(smsToggle).toHaveAttribute("aria-disabled", "true", { timeout: 8000 });
});

test("SMS toggle becomes enabled after entering a phone number", async ({ page }) => {
  await page.goto("/profile");

  // Wait for page to load
  await page.locator("input[placeholder='Your full name']").waitFor({ timeout: 8000 });

  await page.locator("input[type='tel']").fill("+17780001234");

  const smsToggle = page.locator("[role='switch']").filter({ hasText: "SMS notifications" });
  await expect(smsToggle).not.toHaveAttribute("aria-disabled", "true");
});

test("clicking email toggle flips its aria-checked state", async ({ page }) => {
  await page.goto("/profile");

  const emailToggle = page.locator("[role='switch']").filter({ hasText: "Email notifications" });
  await emailToggle.waitFor({ timeout: 8000 });
  await expect(emailToggle).toHaveAttribute("aria-checked", "true");

  await emailToggle.click();
  await expect(emailToggle).toHaveAttribute("aria-checked", "false");

  await emailToggle.click();
  await expect(emailToggle).toHaveAttribute("aria-checked", "true");
});

test("Save changes button sends PUT request with updated values", async ({ page }) => {
  let putBody: Record<string, unknown> = {};

  await page.route("/api/profile", (route) => {
    if (route.request().method() === "PUT") {
      putBody = route.request().postDataJSON() as Record<string, unknown>;
      route.fulfill({ json: { ...MOCK_PROFILE, name: "New Name" } });
    } else {
      route.fulfill({ json: MOCK_PROFILE });
    }
  });

  await page.goto("/profile");

  const nameInput = page.locator("input[placeholder='Your full name']");
  await nameInput.waitFor({ timeout: 8000 });
  await nameInput.fill("New Name");

  await page.locator("button", { hasText: "Save changes" }).click();

  // Wait for the PUT to fire
  await page.waitForTimeout(500);
  expect(putBody.name).toBe("New Name");
});

test("shows Changes saved message after successful save", async ({ page }) => {
  await page.goto("/profile");

  await page.locator("input[placeholder='Your full name']").waitFor({ timeout: 8000 });
  await page.locator("button", { hasText: "Save changes" }).click();

  await expect(page.locator("text=Changes saved")).toBeVisible({ timeout: 5000 });
});
