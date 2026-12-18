import { vi, describe, it, expect, beforeEach } from "vitest";
import { testApiHandler } from "next-test-api-route-handler";

const mockConstructEvent = vi.hoisted(() => vi.fn());

vi.mock("@/lib/prisma");
vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    webhooks: { constructEvent: mockConstructEvent },
  }),
}));

import { prisma } from "@/lib/prisma";
import * as handler from "./route";

beforeEach(() => {
  vi.clearAllMocks();
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
});

describe("POST /api/billing/webhook", () => {
  it("returns 501 when no webhook secret is configured", async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "POST", body: "{}" });
        expect(res.status).toBe(501);
      },
    });
  });

  it("returns 400 when signature verification fails", async () => {
    mockConstructEvent.mockImplementation(() => {
      throw new Error("bad signature");
    });

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "stripe-signature": "bad" },
          body: "{}",
        });
        expect(res.status).toBe(400);
      },
    });
  });

  it("upgrades the org to PRO on checkout.session.completed", async () => {
    mockConstructEvent.mockReturnValue({
      type: "checkout.session.completed",
      data: {
        object: {
          metadata: { organizationId: "org-1" },
          subscription: "sub_123",
          customer: "cus_123",
        },
      },
    });
    vi.mocked(prisma.organization.update).mockResolvedValue({} as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "stripe-signature": "valid" },
          body: "{}",
        });
        expect(res.status).toBe(200);
        expect(prisma.organization.update).toHaveBeenCalledWith({
          where: { id: "org-1" },
          data: {
            plan: "PRO",
            stripeCustomerId: "cus_123",
            stripeSubscriptionId: "sub_123",
            subscriptionStatus: "active",
          },
        });
      },
    });
  });

  it("does nothing on checkout.session.completed when metadata is missing", async () => {
    mockConstructEvent.mockReturnValue({
      type: "checkout.session.completed",
      data: { object: { metadata: {}, subscription: null, customer: null } },
    });

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "POST", headers: { "stripe-signature": "valid" }, body: "{}" });
        expect(res.status).toBe(200);
        expect(prisma.organization.update).not.toHaveBeenCalled();
      },
    });
  });

  it("syncs subscription status on customer.subscription.updated", async () => {
    mockConstructEvent.mockReturnValue({
      type: "customer.subscription.updated",
      data: { object: { metadata: { organizationId: "org-1" }, status: "past_due" } },
    });
    vi.mocked(prisma.organization.update).mockResolvedValue({} as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({ method: "POST", headers: { "stripe-signature": "valid" }, body: "{}" });
        expect(prisma.organization.update).toHaveBeenCalledWith({
          where: { id: "org-1" },
          data: { subscriptionStatus: "past_due" },
        });
      },
    });
  });

  it("downgrades the org to FREE on customer.subscription.deleted", async () => {
    mockConstructEvent.mockReturnValue({
      type: "customer.subscription.deleted",
      data: { object: { metadata: { organizationId: "org-1" } } },
    });
    vi.mocked(prisma.organization.update).mockResolvedValue({} as any);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        await fetch({ method: "POST", headers: { "stripe-signature": "valid" }, body: "{}" });
        expect(prisma.organization.update).toHaveBeenCalledWith({
          where: { id: "org-1" },
          data: { plan: "FREE", subscriptionStatus: "canceled" },
        });
      },
    });
  });

  it("acknowledges unhandled event types without touching the database", async () => {
    mockConstructEvent.mockReturnValue({ type: "invoice.paid", data: { object: {} } });

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "POST", headers: { "stripe-signature": "valid" }, body: "{}" });
        expect(res.status).toBe(200);
        expect(prisma.organization.update).not.toHaveBeenCalled();
      },
    });
  });
});
