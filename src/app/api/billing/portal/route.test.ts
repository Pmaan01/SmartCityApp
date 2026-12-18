import { vi, describe, it, expect, beforeEach } from "vitest";
import { testApiHandler } from "next-test-api-route-handler";

const mockAuth = vi.hoisted(() => vi.fn());
const mockStripeConfigured = vi.hoisted(() => vi.fn());
const mockPortalCreate = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("@/lib/prisma");
vi.mock("@/lib/stripe", () => ({
  stripeConfigured: mockStripeConfigured,
  getStripe: () => ({
    billingPortal: { sessions: { create: mockPortalCreate } },
  }),
}));

import { prisma } from "@/lib/prisma";
import * as handler from "./route";

const ADMIN_SESSION = {
  user: { id: "admin-1", role: "ADMIN", email: "admin@example.com", organizationId: "org-1" },
};

beforeEach(() => {
  vi.clearAllMocks();
  mockStripeConfigured.mockReturnValue(true);
});

describe("POST /api/billing/portal", () => {
  it("returns 403 when the caller is not an org ADMIN", async () => {
    mockAuth.mockResolvedValue({ user: { ...ADMIN_SESSION.user, role: "WORKER" } });

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "POST" });
        expect(res.status).toBe(403);
      },
    });
  });

  it("returns 501 when Stripe isn't configured", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);
    mockStripeConfigured.mockReturnValue(false);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "POST" });
        expect(res.status).toBe(501);
      },
    });
  });

  it("returns 400 when the org has no Stripe customer id", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);
    vi.mocked(prisma.organization.findUnique).mockResolvedValue({ id: "org-1", stripeCustomerId: null } as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "POST" });
        expect(res.status).toBe(400);
      },
    });
  });

  it("creates a billing portal session and returns its url", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);
    vi.mocked(prisma.organization.findUnique).mockResolvedValue({ id: "org-1", stripeCustomerId: "cus_123" } as any);
    mockPortalCreate.mockResolvedValue({ url: "https://billing.stripe.com/portal-1" });

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "POST" });
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data.url).toBe("https://billing.stripe.com/portal-1");
        expect(mockPortalCreate).toHaveBeenCalledWith(
          expect.objectContaining({ customer: "cus_123" })
        );
      },
    });
  });
});
