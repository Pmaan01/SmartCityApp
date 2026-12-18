import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import type Stripe from "stripe";

// POST /api/billing/webhook — Stripe sends subscription lifecycle events here
export async function POST(req: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 501 });
  }

  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature ?? "", webhookSecret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const checkoutSession = event.data.object as Stripe.Checkout.Session;
      const organizationId = checkoutSession.metadata?.organizationId;
      if (organizationId && checkoutSession.subscription && checkoutSession.customer) {
        await prisma.organization.update({
          where: { id: organizationId },
          data: {
            plan: "PRO",
            stripeCustomerId: String(checkoutSession.customer),
            stripeSubscriptionId: String(checkoutSession.subscription),
            subscriptionStatus: "active",
          },
        });
      }
      break;
    }

    case "customer.subscription.updated": {
      const subscription = event.data.object as Stripe.Subscription;
      const organizationId = subscription.metadata?.organizationId;
      if (organizationId) {
        await prisma.organization.update({
          where: { id: organizationId },
          data: { subscriptionStatus: subscription.status },
        });
      }
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const organizationId = subscription.metadata?.organizationId;
      if (organizationId) {
        await prisma.organization.update({
          where: { id: organizationId },
          data: { plan: "FREE", subscriptionStatus: "canceled" },
        });
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}
