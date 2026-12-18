import { test, expect } from "@playwright/test";

test.describe("Notification bell", () => {
  test("bell renders in the navigation bar", async ({ page }) => {
    await page.route("/api/notifications", (route) => {
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ notifications: [], unreadCount: 0 }),
      });
    });

    await page.goto("/dashboard");
    await expect(page.getByRole("button", { name: /Notifications/i })).toBeVisible();
  });

  test("shows unread badge with correct count", async ({ page }) => {
    await page.route("/api/notifications", (route) => {
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          notifications: [
            {
              id: "n1",
              body: 'Your issue "Pothole" is now In Progress',
              read: false,
              sentAt: new Date().toISOString(),
              issue: { id: "issue-1", title: "Pothole", status: "IN_PROGRESS" },
            },
            {
              id: "n2",
              body: 'Your issue "Graffiti" has been Resolved',
              read: false,
              sentAt: new Date().toISOString(),
              issue: { id: "issue-2", title: "Graffiti", status: "RESOLVED" },
            },
          ],
          unreadCount: 2,
        }),
      });
    });

    await page.goto("/dashboard");

    const bell = page.getByRole("button", { name: /Notifications/i });
    await expect(bell).toBeVisible();

    // Badge inside the bell button
    const badge = bell.locator("span");
    await expect(badge).toContainText("2");
  });

  test("badge shows 9+ when unread count is above 9", async ({ page }) => {
    await page.route("/api/notifications", (route) => {
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ notifications: [], unreadCount: 12 }),
      });
    });

    await page.goto("/dashboard");
    const badge = page.getByRole("button", { name: /Notifications/i }).locator("span");
    await expect(badge).toContainText("9+");
  });

  test("no badge shown when unread count is 0", async ({ page }) => {
    await page.route("/api/notifications", (route) => {
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ notifications: [], unreadCount: 0 }),
      });
    });

    await page.goto("/dashboard");
    const bell = page.getByRole("button", { name: /Notifications/i });
    await expect(bell.locator("span")).not.toBeVisible();
  });

  test("clicking bell opens dropdown with notifications", async ({ page }) => {
    await page.route("/api/notifications", (route) => {
      if (route.request().method() === "GET") {
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            notifications: [
              {
                id: "n1",
                body: 'Your issue "Pothole" is now In Progress',
                read: false,
                sentAt: new Date(Date.now() - 60000).toISOString(),
                issue: { id: "issue-1", title: "Pothole", status: "IN_PROGRESS" },
              },
            ],
            unreadCount: 1,
          }),
        });
      } else {
        // PATCH to mark read
        route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
      }
    });

    await page.goto("/dashboard");

    await page.getByRole("button", { name: /Notifications/i }).click();

    await expect(page.getByText("Notifications")).toBeVisible();
    await expect(page.getByText(/Your issue "Pothole" is now In Progress/)).toBeVisible();
  });

  test("empty state shown when no notifications", async ({ page }) => {
    await page.route("/api/notifications", (route) => {
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ notifications: [], unreadCount: 0 }),
      });
    });

    await page.goto("/dashboard");
    await page.getByRole("button", { name: /Notifications/i }).click();

    await expect(page.getByText(/No notifications yet/i)).toBeVisible();
  });
});
