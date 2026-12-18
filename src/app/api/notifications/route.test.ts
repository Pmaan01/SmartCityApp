import { vi, describe, it, expect, beforeEach } from "vitest";
import { testApiHandler } from "next-test-api-route-handler";

const mockAuth = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("@/lib/prisma");

import { prisma } from "@/lib/prisma";
import * as handler from "./route";

const SESSION = { user: { id: "user-1", role: "CITIZEN", email: "citizen@example.com" } };

const NOTIFICATION_STUB = {
  id: "notif-1",
  userId: "user-1",
  issueId: "issue-1",
  channel: "IN_APP",
  subject: 'Issue Update: "Pothole"',
  body: "Status changed",
  read: false,
  sentAt: new Date().toISOString(),
  issue: { id: "issue-1", title: "Pothole", status: "IN_PROGRESS" },
};

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue(SESSION);
});

describe("GET /api/notifications", () => {
  it("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        expect(res.status).toBe(401);
      },
    });
  });

  it("returns notifications and unreadCount", async () => {
    vi.mocked(prisma.notification.findMany).mockResolvedValue([NOTIFICATION_STUB] as any);
    vi.mocked(prisma.notification.count).mockResolvedValue(1);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data.notifications).toHaveLength(1);
        expect(data.unreadCount).toBe(1);
      },
    });
  });

  it("queries only IN_APP notifications for the current user", async () => {
    vi.mocked(prisma.notification.findMany).mockResolvedValue([]);
    vi.mocked(prisma.notification.count).mockResolvedValue(0);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({ method: "GET" });
        expect(prisma.notification.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({ userId: "user-1", channel: "IN_APP" }),
          })
        );
      },
    });
  });

  it("returns 0 unreadCount when all notifications are read", async () => {
    vi.mocked(prisma.notification.findMany).mockResolvedValue([
      { ...NOTIFICATION_STUB, read: true },
    ] as any);
    vi.mocked(prisma.notification.count).mockResolvedValue(0);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        const data = await res.json();
        expect(data.unreadCount).toBe(0);
      },
    });
  });
});

describe("PATCH /api/notifications", () => {
  it("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "PATCH" });
        expect(res.status).toBe(401);
      },
    });
  });

  it("marks all unread IN_APP notifications as read for the user", async () => {
    vi.mocked(prisma.notification.updateMany).mockResolvedValue({ count: 3 } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "PATCH" });
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data).toEqual({ ok: true });

        expect(prisma.notification.updateMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({ userId: "user-1", channel: "IN_APP", read: false }),
            data: { read: true },
          })
        );
      },
    });
  });
});
