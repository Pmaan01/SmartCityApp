import { vi, describe, it, expect, beforeEach } from "vitest";
import { testApiHandler } from "next-test-api-route-handler";

const mockAuth = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("@/lib/prisma");

import { prisma } from "@/lib/prisma";
import * as handler from "./route";

const NO_ORG_SESSION = {
  user: { id: "user-1", role: "CITIZEN", email: "alice@example.com", organizationId: null },
};

const HAS_ORG_SESSION = {
  user: { id: "user-2", role: "CITIZEN", email: "bob@example.com", organizationId: "org-1" },
};

const ORG_STUB = { id: "org-1", name: "Springfield", slug: "springfield", inviteCode: "invite-abc" };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/organizations/join", () => {
  it("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ inviteCode: "invite-abc" }),
        });
        expect(res.status).toBe(401);
      },
    });
  });

  it("returns 400 when the caller already belongs to an organization", async () => {
    mockAuth.mockResolvedValue(HAS_ORG_SESSION);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ inviteCode: "invite-abc" }),
        });
        expect(res.status).toBe(400);
      },
    });
  });

  it("returns 400 for a missing invite code", async () => {
    mockAuth.mockResolvedValue(NO_ORG_SESSION);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ inviteCode: "" }),
        });
        expect(res.status).toBe(400);
      },
    });
  });

  it("returns 404 for an invalid invite code", async () => {
    mockAuth.mockResolvedValue(NO_ORG_SESSION);
    vi.mocked(prisma.organization.findUnique).mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ inviteCode: "does-not-exist" }),
        });
        expect(res.status).toBe(404);
      },
    });
  });

  it("joins the organization and demotes the caller to CITIZEN", async () => {
    mockAuth.mockResolvedValue(NO_ORG_SESSION);
    vi.mocked(prisma.organization.findUnique).mockResolvedValue(ORG_STUB as any);
    vi.mocked(prisma.user.update).mockResolvedValue({} as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ inviteCode: "invite-abc" }),
        });
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data.organization.id).toBe("org-1");

        expect(prisma.user.update).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { id: "user-1" },
            data: { organizationId: "org-1", role: "CITIZEN" },
          })
        );
      },
    });
  });
});
