import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStripe, stripeConfigured } from "@/lib/stripe";

// POST /api/billing/portal — admin opens the Stripe customer portal to manage/cancel their subscription
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user.organizationId || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!stripeConfigured()) {
    return NextResponse.json({ error: "Billing isn't configured yet." }, { status: 501 });
  }

  const organization = await prisma.organization.findUnique({ where: { id: session.user.organizationId } });
  if (!organization?.stripeCustomerId) {
    return NextResponse.json({ error: "No active subscription to manage." }, { status: 400 });
  }

  const origin = new URL(req.url).origin;

  const portalSession = await getStripe().billingPortal.sessions.create({
    customer: organization.stripeCustomerId,
    return_url: `${origin}/admin/billing`,
  });

  return NextResponse.json({ url: portalSession.url });
}
