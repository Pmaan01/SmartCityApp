import { vi, describe, it, expect, beforeEach } from "vitest";
import { testApiHandler } from "next-test-api-route-handler";

const mockAuth = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("@/lib/prisma");

import { prisma } from "@/lib/prisma";
import * as handler from "./route";

const ADMIN_SESSION = {
  user: { id: "admin-1", role: "ADMIN", email: "admin@example.com", organizationId: "org-1" },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.issue.findMany).mockResolvedValue([] as any);
  vi.mocked(prisma.issue.count).mockResolvedValue(0 as any);
  vi.mocked(prisma.issue.groupBy).mockResolvedValue([] as any);
});

describe("GET /api/reports/pdf", () => {
  it("returns 403 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        expect(res.status).toBe(403);
      },
    });
  });

  it("returns 403 when the caller is not an ADMIN", async () => {
    mockAuth.mockResolvedValue({ user: { ...ADMIN_SESSION.user, role: "CITIZEN" } });

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        expect(res.status).toBe(403);
      },
    });
  });

  it("returns 403 when the caller has no organization", async () => {
    mockAuth.mockResolvedValue({ user: { ...ADMIN_SESSION.user, organizationId: null } });

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        expect(res.status).toBe(403);
      },
    });
  });

  it("scopes every aggregate query to the caller's organization", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);

    await testApiHandler({
      appHandler: handler,
      url: "/api/reports/pdf?month=2026-03",
      test: async ({ fetch }) => {
        await fetch({ method: "GET" });
        expect(prisma.issue.findMany).toHaveBeenCalledWith(
          expect.objectContaining({ where: expect.objectContaining({ organizationId: "org-1" }) })
        );
        expect(prisma.issue.count).toHaveBeenCalledWith(
          expect.objectContaining({ where: expect.objectContaining({ organizationId: "org-1" }) })
        );
        expect(prisma.issue.groupBy).toHaveBeenCalledWith(
          expect.objectContaining({ where: expect.objectContaining({ organizationId: "org-1" }) })
        );
      },
    });
  });

  it("defaults to the current calendar month when no month param is given", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);
    const now = new Date();

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        const data = await res.json();
        expect(data.period).toBe(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
      },
    });
  });

  it("parses an explicit month param and computes open = total - resolved", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);
    vi.mocked(prisma.issue.count).mockResolvedValueOnce(10 as any).mockResolvedValueOnce(4 as any);

    await testApiHandler({
      appHandler: handler,
      url: "/api/reports/pdf?month=2026-03",
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        const data = await res.json();
        expect(data.period).toBe("2026-03");
        expect(data.summary).toEqual({ total: 10, resolved: 4, open: 6 });
      },
    });
  });
});
