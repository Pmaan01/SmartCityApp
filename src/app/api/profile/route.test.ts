import { vi, describe, it, expect, beforeEach } from "vitest";
import { testApiHandler } from "next-test-api-route-handler";

const mockAuth = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("@/lib/prisma");

import { prisma } from "@/lib/prisma";
import * as handler from "./route";

const SESSION = { user: { id: "user-1", role: "CITIZEN", email: "alice@example.com" } };

const USER_STUB = {
  id: "user-1",
  name: "Alice",
  email: "alice@example.com",
  image: null,
  phone: null,
  notificationEmail: true,
  notificationSms: false,
  createdAt: new Date().toISOString(),
};

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue(SESSION);
});

describe("GET /api/profile", () => {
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

  it("returns the user profile", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(USER_STUB as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data.id).toBe("user-1");
        expect(data.email).toBe("alice@example.com");
        expect(data.notificationEmail).toBe(true);
      },
    });
  });

  it("fetches user by session id", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(USER_STUB as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({ method: "GET" });
        expect(prisma.user.findUnique).toHaveBeenCalledWith(
          expect.objectContaining({ where: { id: "user-1" } })
        );
      },
    });
  });
});

describe("PUT /api/profile", () => {
  it("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "Bob" }),
        });
        expect(res.status).toBe(401);
      },
    });
  });

  it("updates the user and returns the updated record", async () => {
    const updated = { ...USER_STUB, name: "Alice Updated", phone: "+17780001234" };
    vi.mocked(prisma.user.update).mockResolvedValue(updated as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "Alice Updated", phone: "+17780001234" }),
        });
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data.name).toBe("Alice Updated");
        expect(data.phone).toBe("+17780001234");
      },
    });
  });

  it("updates notificationEmail preference", async () => {
    vi.mocked(prisma.user.update).mockResolvedValue({ ...USER_STUB, notificationEmail: false } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notificationEmail: false }),
        });
        expect(prisma.user.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ notificationEmail: false }),
          })
        );
      },
    });
  });

  it("updates notificationSms preference", async () => {
    vi.mocked(prisma.user.update).mockResolvedValue({ ...USER_STUB, notificationSms: true } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notificationSms: true }),
        });
        expect(prisma.user.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ notificationSms: true }),
          })
        );
      },
    });
  });

  it("trims whitespace from name", async () => {
    vi.mocked(prisma.user.update).mockResolvedValue({ ...USER_STUB, name: "Alice" } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "  Alice  " }),
        });
        expect(prisma.user.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ name: "Alice" }),
          })
        );
      },
    });
  });

  it("sets name to null when an empty string is sent", async () => {
    vi.mocked(prisma.user.update).mockResolvedValue({ ...USER_STUB, name: null } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "" }),
        });
        expect(prisma.user.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ name: null }),
          })
        );
      },
    });
  });
});
