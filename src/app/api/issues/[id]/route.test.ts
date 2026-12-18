import { vi, describe, it, expect, beforeEach } from "vitest";
import { testApiHandler } from "next-test-api-route-handler";

const mockAuth = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("@/lib/prisma");
vi.mock("@/lib/notifications", () => ({
  notifyStatusChange: vi.fn().mockResolvedValue(undefined),
}));

import { prisma } from "@/lib/prisma";
import { notifyStatusChange } from "@/lib/notifications";
import * as handler from "./route";

const ADMIN_SESSION = { user: { id: "admin-1", role: "ADMIN", email: "admin@example.com", organizationId: "org-1" } };
const WORKER_SESSION = { user: { id: "worker-1", role: "WORKER", email: "worker@example.com", organizationId: "org-1" } };
const CITIZEN_SESSION = { user: { id: "user-1", role: "CITIZEN", email: "citizen@example.com", organizationId: "org-1" } };

const ISSUE_STUB = {
  id: "issue-1",
  title: "Pothole on Oak Ave",
  description: "Large pothole",
  status: "SUBMITTED",
  priority: 2,
  category: "POTHOLE",
  lat: 49.28,
  lng: -123.12,
  address: "Oak Ave",
  photoUrl: null,
  aiSummary: null,
  resolvedAt: null,
  organizationId: "org-1",
  createdAt: new Date().toISOString(),
  reportedBy: { id: "user-1", name: "Alice", image: null, email: "alice@test.com" },
  assignedTo: null,
  comments: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue(ADMIN_SESSION);
  vi.mocked(prisma.issue.findUnique).mockResolvedValue(ISSUE_STUB as any);
});

describe("GET /api/issues/[id]", () => {
  it("returns the issue when found", async () => {
    vi.mocked(prisma.issue.findUnique).mockResolvedValue(ISSUE_STUB as any);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data.id).toBe("issue-1");
        expect(data.title).toBe("Pothole on Oak Ave");
      },
    });
  });

  it("returns 404 when the issue is not found", async () => {
    vi.mocked(prisma.issue.findUnique).mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      params: { id: "nonexistent" },
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        expect(res.status).toBe(404);
        const data = await res.json();
        expect(data.error).toBe("Not found");
      },
    });
  });

  it("requires authentication", async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        expect(res.status).toBe(401);
      },
    });
  });

  it("returns 404 when the issue belongs to a different organization", async () => {
    vi.mocked(prisma.issue.findUnique).mockResolvedValue({ ...ISSUE_STUB, organizationId: "org-2" } as any);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        expect(res.status).toBe(404);
      },
    });
  });
});

describe("PATCH /api/issues/[id]", () => {
  it("returns 403 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "IN_PROGRESS" }),
        });
        expect(res.status).toBe(403);
      },
    });
  });

  it("returns 403 for CITIZEN role", async () => {
    mockAuth.mockResolvedValue(CITIZEN_SESSION);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "IN_PROGRESS" }),
        });
        expect(res.status).toBe(403);
      },
    });
  });

  it("allows ADMIN role to update an issue", async () => {
    vi.mocked(prisma.issue.update).mockResolvedValue({ ...ISSUE_STUB, status: "IN_PROGRESS" } as any);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "IN_PROGRESS" }),
        });
        expect(res.status).toBe(200);
      },
    });
  });

  it("allows WORKER role to update an issue", async () => {
    mockAuth.mockResolvedValue(WORKER_SESSION);
    vi.mocked(prisma.issue.update).mockResolvedValue({ ...ISSUE_STUB, status: "ASSIGNED" } as any);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "ASSIGNED" }),
        });
        expect(res.status).toBe(200);
      },
    });
  });

  it("calls notifyStatusChange when status is provided", async () => {
    vi.mocked(prisma.issue.update).mockResolvedValue({ ...ISSUE_STUB, status: "IN_PROGRESS" } as any);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        await fetch({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "IN_PROGRESS" }),
        });
        expect(notifyStatusChange).toHaveBeenCalledWith("issue-1", "IN_PROGRESS");
      },
    });
  });

  it("does not call notifyStatusChange when status is not in body", async () => {
    vi.mocked(prisma.issue.update).mockResolvedValue({ ...ISSUE_STUB, priority: 3 } as any);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        await fetch({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ priority: 3 }),
        });
        expect(notifyStatusChange).not.toHaveBeenCalled();
      },
    });
  });

  it("sets resolvedAt when status is RESOLVED", async () => {
    vi.mocked(prisma.issue.update).mockResolvedValue({
      ...ISSUE_STUB,
      status: "RESOLVED",
      resolvedAt: new Date().toISOString(),
    } as any);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        await fetch({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "RESOLVED" }),
        });
        expect(prisma.issue.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ resolvedAt: expect.any(Date) }),
          })
        );
      },
    });
  });

  it("does not set resolvedAt when status is not RESOLVED", async () => {
    vi.mocked(prisma.issue.update).mockResolvedValue({ ...ISSUE_STUB, status: "IN_PROGRESS" } as any);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        await fetch({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "IN_PROGRESS" }),
        });
        const call = vi.mocked(prisma.issue.update).mock.calls[0][0] as any;
        expect(call.data).not.toHaveProperty("resolvedAt");
      },
    });
  });
});
