import { vi, describe, it, expect, beforeEach } from "vitest";
import { testApiHandler } from "next-test-api-route-handler";

const mockAuth = vi.hoisted(() => vi.fn());
const mockStripeConfigured = vi.hoisted(() => vi.fn());
const mockCheckoutCreate = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("@/lib/prisma");
vi.mock("@/lib/stripe", () => ({
  stripeConfigured: mockStripeConfigured,
  getStripe: () => ({
    checkout: { sessions: { create: mockCheckoutCreate } },
  }),
}));

import { prisma } from "@/lib/prisma";
import * as handler from "./route";

const ADMIN_SESSION = {
  user: { id: "admin-1", role: "ADMIN", email: "admin@example.com", organizationId: "org-1" },
};

const ORG_STUB = { id: "org-1", name: "Springfield", stripeCustomerId: null };

beforeEach(() => {
  vi.clearAllMocks();
  mockStripeConfigured.mockReturnValue(true);
  process.env.STRIPE_PRICE_PRO_MONTHLY = "price_123";
});

describe("POST /api/billing/checkout", () => {
  it("returns 403 when the caller is not an org ADMIN", async () => {
    mockAuth.mockResolvedValue({ user: { ...ADMIN_SESSION.user, role: "CITIZEN" } });

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "POST" });
        expect(res.status).toBe(403);
      },
    });
  });

  it("returns 403 when the caller has no organization", async () => {
    mockAuth.mockResolvedValue({ user: { ...ADMIN_SESSION.user, organizationId: null } });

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

  it("returns 501 when no price is configured", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);
    delete process.env.STRIPE_PRICE_PRO_MONTHLY;

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "POST" });
        expect(res.status).toBe(501);
      },
    });
  });

  it("returns 404 when the organization no longer exists", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);
    vi.mocked(prisma.organization.findUnique).mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "POST" });
        expect(res.status).toBe(404);
      },
    });
  });

  it("creates a Checkout session and returns its url", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);
    vi.mocked(prisma.organization.findUnique).mockResolvedValue(ORG_STUB as any);
    mockCheckoutCreate.mockResolvedValue({ url: "https://checkout.stripe.com/session-1" });

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "POST" });
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data.url).toBe("https://checkout.stripe.com/session-1");

        expect(mockCheckoutCreate).toHaveBeenCalledWith(
          expect.objectContaining({
            mode: "subscription",
            line_items: [{ price: "price_123", quantity: 1 }],
            metadata: { organizationId: "org-1" },
          })
        );
      },
    });
  });

  it("passes the existing Stripe customer id when the org already has one", async () => {
    mockAuth.mockResolvedValue(ADMIN_SESSION);
    vi.mocked(prisma.organization.findUnique).mockResolvedValue({ ...ORG_STUB, stripeCustomerId: "cus_123" } as any);
    mockCheckoutCreate.mockResolvedValue({ url: "https://checkout.stripe.com/session-2" });

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({ method: "POST" });
        expect(mockCheckoutCreate).toHaveBeenCalledWith(
          expect.objectContaining({ customer: "cus_123", customer_email: undefined })
        );
      },
    });
  });
});
