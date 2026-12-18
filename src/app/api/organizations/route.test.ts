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

const ADMIN_SESSION = {
  user: { id: "admin-1", role: "ADMIN", email: "admin@example.com", organizationId: "org-1" },
};

const ORG_STUB = {
  id: "org-1",
  name: "Springfield",
  slug: "springfield",
  plan: "FREE",
  inviteCode: "invite-abc",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/organizations", () => {
  it("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "Springfield" }),
        });
        expect(res.status).toBe(401);
      },
    });
  });

  it("returns 400 when the caller already belongs to an organization", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "Springfield" }),
        });
        expect(res.status).toBe(400);
      },
    });
  });

  it("returns 400 for an invalid body", async () => {
    mockAuth.mockResolvedValue(NO_ORG_SESSION);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "A" }),
        });
        expect(res.status).toBe(400);
      },
    });
  });

  it("creates an organization, slugifies the name, and promotes the caller to ADMIN", async () => {
    mockAuth.mockResolvedValue(NO_ORG_SESSION);
    vi.mocked(prisma.organization.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.organization.create).mockResolvedValue(ORG_STUB as any);
    vi.mocked(prisma.user.update).mockResolvedValue({} as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "Springfield" }),
        });
        expect(res.status).toBe(201);
        const data = await res.json();
        expect(data.organization.slug).toBe("springfield");

        expect(prisma.organization.create).toHaveBeenCalledWith(
          expect.objectContaining({ data: expect.objectContaining({ name: "Springfield", slug: "springfield" }) })
        );
        expect(prisma.user.update).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { id: "user-1" },
            data: { organizationId: "org-1", role: "ADMIN" },
          })
        );
      },
    });
  });

  it("appends a numeric suffix when the slug is already taken", async () => {
    mockAuth.mockResolvedValue(NO_ORG_SESSION);
    vi.mocked(prisma.organization.findUnique)
      .mockResolvedValueOnce(ORG_STUB as any) // "springfield" taken
      .mockResolvedValueOnce(null); // "springfield-2" free
    vi.mocked(prisma.organization.create).mockResolvedValue({ ...ORG_STUB, slug: "springfield-2" } as any);
    vi.mocked(prisma.user.update).mockResolvedValue({} as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "Springfield" }),
        });
        expect(prisma.organization.create).toHaveBeenCalledWith(
          expect.objectContaining({ data: expect.objectContaining({ slug: "springfield-2" }) })
        );
      },
    });
  });
});

describe("GET /api/organizations", () => {
  it("returns 401 when the caller has no organization", async () => {
    mockAuth.mockResolvedValue(NO_ORG_SESSION);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        expect(res.status).toBe(401);
      },
    });
  });

  it("returns the caller's organization", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);
    vi.mocked(prisma.organization.findUnique).mockResolvedValue(ORG_STUB as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "GET" });
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data.organization.id).toBe("org-1");
      },
    });
  });
});

describe("PATCH /api/organizations", () => {
  it("returns 403 when the caller is not an ADMIN", async () => {
    mockAuth.mockResolvedValue({ user: { ...ADMIN_SESSION.user, role: "CITIZEN" } });

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "New Name" }),
        });
        expect(res.status).toBe(403);
      },
    });
  });

  it("returns 403 when the caller has no organization", async () => {
    mockAuth.mockResolvedValue(NO_ORG_SESSION);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "New Name" }),
        });
        expect(res.status).toBe(403);
      },
    });
  });

  it("renames the organization", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);
    vi.mocked(prisma.organization.update).mockResolvedValue({ ...ORG_STUB, name: "New Name" } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "New Name" }),
        });
        expect(res.status).toBe(200);
        expect(prisma.organization.update).toHaveBeenCalledWith(
          expect.objectContaining({ data: expect.objectContaining({ name: "New Name" }) })
        );
      },
    });
  });

  it("rotates the invite code when requested", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);
    vi.mocked(prisma.organization.update).mockResolvedValue({ ...ORG_STUB, inviteCode: "new-code" } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rotateInviteCode: true }),
        });
        const callArgs = vi.mocked(prisma.organization.update).mock.calls[0][0];
        expect(callArgs.data.inviteCode).toBeTypeOf("string");
        expect(callArgs.data.inviteCode).not.toBe("invite-abc");
      },
    });
  });

  it("does not change the name when an empty/whitespace-only name is sent", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);
    vi.mocked(prisma.organization.update).mockResolvedValue(ORG_STUB as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "   " }),
        });
        const callArgs = vi.mocked(prisma.organization.update).mock.calls[0][0];
        expect(callArgs.data).not.toHaveProperty("name");
      },
    });
  });
});
