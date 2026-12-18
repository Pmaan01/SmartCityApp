import { vi, describe, it, expect, beforeEach } from "vitest";
import { testApiHandler } from "next-test-api-route-handler";

const mockAuth = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("@/lib/prisma");
vi.mock("@/lib/gemini", () => ({
  categorizeIssue: vi.fn().mockResolvedValue({ category: "POTHOLE", priority: 2, summary: "A pothole" }),
}));
vi.mock("@/lib/plans", () => ({
  canCreateIssue: vi.fn().mockResolvedValue(true),
}));

import { prisma } from "@/lib/prisma";
import { categorizeIssue } from "@/lib/gemini";
import { canCreateIssue } from "@/lib/plans";
import * as handler from "./route";

const CITIZEN_SESSION = {
  user: { id: "user-1", role: "CITIZEN", email: "citizen@example.com", name: "Alice", organizationId: "org-1" },
};

const ISSUE_STUB = {
  id: "issue-1",
  title: "Pothole on Oak Ave",
  description: "Big pothole",
  category: "POTHOLE",
  status: "SUBMITTED",
  priority: 2,
  lat: 49.28,
  lng: -123.12,
  address: "Oak Ave",
  photoUrl: null,
  aiSummary: "A pothole on Oak Ave",
  createdAt: new Date().toISOString(),
  reportedBy: { id: "user-1", name: "Alice", image: null },
  assignedTo: null,
  _count: { comments: 0 },
};

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue(CITIZEN_SESSION);
});

describe("GET /api/issues", () => {
  it("returns all issues when no filters are provided", async () => {
    vi.mocked(prisma.issue.findMany).mockResolvedValue([ISSUE_STUB] as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data).toHaveLength(1);
        expect(data[0].id).toBe("issue-1");
      },
    });
  });

  it("passes status filter to prisma", async () => {
    vi.mocked(prisma.issue.findMany).mockResolvedValue([]);

    await testApiHandler({
      appHandler: handler,
      url: "/api/issues?status=RESOLVED",
      test: async ({ fetch }) => {
        await fetch({ method: "GET" });
        expect(prisma.issue.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({ status: "RESOLVED" }),
          })
        );
      },
    });
  });

  it("passes category filter to prisma", async () => {
    vi.mocked(prisma.issue.findMany).mockResolvedValue([]);

    await testApiHandler({
      appHandler: handler,
      url: "/api/issues?category=POTHOLE",
      test: async ({ fetch }) => {
        await fetch({ method: "GET" });
        expect(prisma.issue.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({ category: "POTHOLE" }),
          })
        );
      },
    });
  });

  it("returns empty array when no issues exist", async () => {
    vi.mocked(prisma.issue.findMany).mockResolvedValue([]);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        const data = await res.json();
        expect(data).toEqual([]);
      },
    });
  });
});

describe("POST /api/issues", () => {
  it("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Test", description: "Test desc" }),
        });
        expect(res.status).toBe(401);
      },
    });
  });

  it("returns 402 when the organization is over its plan's monthly issue limit", async () => {
    vi.mocked(canCreateIssue).mockResolvedValueOnce(false);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Test", description: "Test desc", lat: 0, lng: 0 }),
        });
        expect(res.status).toBe(402);
      },
    });
  });

  it("calls categorizeIssue with the description", async () => {
    vi.mocked(prisma.issue.create).mockResolvedValue({ id: "new-issue" } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: "Pothole",
            description: "Large pothole on Main St",
            lat: 49.28,
            lng: -123.12,
            address: "Main St",
          }),
        });
        expect(categorizeIssue).toHaveBeenCalledWith("Large pothole on Main St");
      },
    });
  });

  it("uses AI category and priority when categorizeIssue succeeds", async () => {
    vi.mocked(categorizeIssue).mockResolvedValue({ category: "POTHOLE", priority: 3, summary: "Deep pothole" });
    vi.mocked(prisma.issue.create).mockResolvedValue({ id: "new-issue" } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Pothole", description: "Deep pothole", lat: 49.28, lng: -123.12, address: "Main" }),
        });
        expect(prisma.issue.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ category: "POTHOLE", priority: 3, aiSummary: "Deep pothole" }),
          })
        );
      },
    });
  });

  it("falls back to body.category when categorizeIssue throws", async () => {
    vi.mocked(categorizeIssue).mockRejectedValue(new Error("Gemini unavailable"));
    vi.mocked(prisma.issue.create).mockResolvedValue({ id: "new-issue" } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Streetlight", description: "Broken light", category: "STREETLIGHT", lat: 0, lng: 0 }),
        });
        expect(prisma.issue.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ category: "STREETLIGHT" }),
          })
        );
      },
    });
  });

  it("uses OTHER and priority 1 when categorizeIssue throws and no body.category", async () => {
    vi.mocked(categorizeIssue).mockRejectedValue(new Error("Gemini unavailable"));
    vi.mocked(prisma.issue.create).mockResolvedValue({ id: "new-issue" } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Something", description: "Something odd", lat: 0, lng: 0 }),
        });
        expect(prisma.issue.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ category: "OTHER", priority: 1 }),
          })
        );
      },
    });
  });

  it("creates issue with the session user id as reportedById", async () => {
    vi.mocked(prisma.issue.create).mockResolvedValue({ id: "new-issue" } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Test", description: "Test description long enough", lat: 0, lng: 0 }),
        });
        expect(prisma.issue.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ reportedById: "user-1", organizationId: "org-1" }),
          })
        );
      },
    });
  });

  it("returns 201 on successful creation", async () => {
    vi.mocked(prisma.issue.create).mockResolvedValue({ id: "new-issue", title: "Test" } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Test", description: "Test description long enough", lat: 0, lng: 0 }),
        });
        expect(res.status).toBe(201);
      },
    });
  });
});
