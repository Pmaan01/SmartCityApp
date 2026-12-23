import { test, expect, type Page } from "@playwright/test";
import path from "path";

// Smoke-tests the phone-first (390px) layout: no horizontal overflow, the
// hamburger nav drawers work, and the core citizen/admin flows are usable.
const SCREEN_DIR = path.join(__dirname, "../../../test-results/mobile-screens");
const TEST_PHOTO = path.join(__dirname, "fixtures/test-photo.png");

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    overflow.scrollWidth,
    `${label}: scrollWidth(${overflow.scrollWidth}) should not exceed clientWidth(${overflow.clientWidth})`
  ).toBeLessThanOrEqual(overflow.clientWidth + 1);
}

test.describe("Mobile (390px) — unauthenticated", () => {
  test("home page", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await assertNoHorizontalOverflow(page, "home");
    await page.screenshot({ path: path.join(SCREEN_DIR, "home.png"), fullPage: true });
  });

  test("sign-in page has a large tappable Google button", async ({ page }) => {
    await page.goto("/auth/signin");
    await assertNoHorizontalOverflow(page, "signin");
    const btn = page.getByRole("button", { name: /continue with google/i });
    await expect(btn).toBeVisible();
    const box = await btn.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe("Mobile (390px) — citizen", () => {
  test("dashboard, nav drawer, map link, profile", async ({ page }) => {
    await page.goto("/dashboard");
    await assertNoHorizontalOverflow(page, "dashboard");

    // Hamburger opens drawer with nav items + sign out, no overflow (citizen role: no "My Tasks")
    await page.getByLabel("Open menu").click();
    await expect(page.getByRole("link", { name: /report/i }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "My Tasks" })).toHaveCount(0);
    await assertNoHorizontalOverflow(page, "dashboard-drawer-open");
    await page.getByRole("link", { name: "City Map" }).click();
    await expect(page).toHaveURL(/\/map/);

    await page.goto("/profile");
    await page.waitForSelector("text=Personal info");
    await assertNoHorizontalOverflow(page, "profile");
  });

  test("city map renders and header fits", async ({ page }) => {
    await page.goto("/map");
    await page.waitForTimeout(2500); // let the map tiles load
    await assertNoHorizontalOverflow(page, "map");
  });

  test("full report flow: details -> pin location -> photo -> submit", async ({ page }) => {
    await page.goto("/report");
    await assertNoHorizontalOverflow(page, "report-step1");

    await page.getByPlaceholder(/large pothole/i).fill("Broken streetlight on 5th Ave");
    await page.getByPlaceholder(/describe the issue/i).fill(
      "The streetlight has been flickering and went fully dark last night, it's a safety hazard for pedestrians."
    );
    await page.getByRole("button", { name: /streetlight/i }).click();
    await page.getByRole("button", { name: /next: pin location/i }).click();

    await expect(page.getByText(/step 2 of 3/i)).toBeVisible();
    await page.waitForTimeout(2000); // let the map load
    await assertNoHorizontalOverflow(page, "report-step2");

    // Click near the center of the map to drop a pin
    const mapBox = page.locator(".gm-style").first();
    await mapBox.waitFor({ state: "visible", timeout: 15000 });
    const box = await mapBox.boundingBox();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);

    const nextBtn = page.getByRole("button", { name: /next: add photo/i });
    await expect(nextBtn).toBeEnabled({ timeout: 10000 });
    await nextBtn.click();

    await expect(page.getByText(/step 3 of 3/i)).toBeVisible();
    await assertNoHorizontalOverflow(page, "report-step3");

    await page.setInputFiles('input[type="file"]', TEST_PHOTO);
    await expect(page.getByText(/remove photo/i)).toBeVisible();

    await page.getByRole("button", { name: /submit report/i }).click();
    // Submission must succeed even if photo storage is unavailable — photo is optional.
    await expect(page).toHaveURL(/\/dashboard\?submitted=1/, { timeout: 20000 });
    await expect(page.getByText(/your report was submitted/i)).toBeVisible();
    await expect(page.getByText("Broken streetlight on 5th Ave").first()).toBeVisible();
  });
});

test.describe("Mobile (390px) — worker", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("worker role sees My Tasks in drawer and worker dashboard renders", async ({ page, baseURL }) => {
    await page.goto(`${baseURL}/api/test-auth?role=WORKER&email=worker-playwright@test.local`);
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByLabel("Open menu").click();
    await expect(page.getByRole("link", { name: "My Tasks" })).toBeVisible();
    await page.getByRole("link", { name: "My Tasks" }).click();
    await expect(page).toHaveURL(/\/worker/);
    await assertNoHorizontalOverflow(page, "worker");
  });
});

test.describe("Mobile (390px) — admin", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("admin dashboard shows mobile cards (not the table), supports assign + status update, nav drawer works", async ({ page, baseURL }) => {
    await page.goto(`${baseURL}/api/test-auth?role=ADMIN&email=admin-playwright@test.local`);
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto("/admin");
    await page.waitForLoadState("networkidle");
    await assertNoHorizontalOverflow(page, "admin-dashboard");

    // Desktop table must be hidden, mobile cards must be visible
    await expect(page.locator("table")).toBeHidden();

    const mobileList = page.getByTestId("mobile-issue-list");
    await expect(mobileList).toBeVisible();
    const firstCard = mobileList.locator("> div").first();

    if (await firstCard.count()) {
      const statusSelect = firstCard.locator("select").first();
      await statusSelect.selectOption("IN_REVIEW");
      const assigneeSelect = firstCard.locator("select").nth(2);
      if ((await assigneeSelect.locator("option").count()) > 1) {
        await assigneeSelect.selectOption({ index: 1 });
      }
    }

    // Hamburger nav drawer
    await page.getByLabel("Open menu").click();
    await expect(page.getByRole("link", { name: "Settings" })).toBeVisible();
    await assertNoHorizontalOverflow(page, "admin-drawer-open");
    await page.getByRole("link", { name: "Billing" }).click();
    await expect(page).toHaveURL(/\/admin\/billing/);
    await assertNoHorizontalOverflow(page, "admin-billing");

    await page.goto("/admin/settings");
    await assertNoHorizontalOverflow(page, "admin-settings");
  });
});
