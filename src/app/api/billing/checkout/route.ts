import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStripe, stripeConfigured } from "@/lib/stripe";

// POST /api/billing/checkout — admin starts a Stripe Checkout session to upgrade to Pro
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user.organizationId || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!stripeConfigured()) {
    return NextResponse.json({ error: "Billing isn't configured yet. Add STRIPE_SECRET_KEY to enable it." }, { status: 501 });
  }

  const priceId = process.env.STRIPE_PRICE_PRO_MONTHLY;
  if (!priceId) {
    return NextResponse.json({ error: "No price configured for this plan." }, { status: 501 });
  }

  const organization = await prisma.organization.findUnique({ where: { id: session.user.organizationId } });
  if (!organization) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const origin = new URL(req.url).origin;

  const checkoutSession = await getStripe().checkout.sessions.create({
    mode: "subscription",
    customer: organization.stripeCustomerId ?? undefined,
    customer_email: organization.stripeCustomerId ? undefined : session.user.email ?? undefined,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${origin}/admin/billing?success=1`,
    cancel_url: `${origin}/admin/billing?canceled=1`,
    client_reference_id: organization.id,
    metadata: { organizationId: organization.id },
    subscription_data: { metadata: { organizationId: organization.id } },
  });

  return NextResponse.json({ url: checkoutSession.url });
}
