import type { Plan } from "@prisma/client";

export type PlanConfig = {
  id: Plan;
  name: string;
  price: string;
  priceSuffix: string;
  maxIssuesPerMonth: number | null;
  maxAdmins: number | null;
  features: string[];
  stripePriceEnvVar?: "STRIPE_PRICE_PRO_MONTHLY";
};

export const PLANS: Record<Plan, PlanConfig> = {
  FREE: {
    id: "FREE",
    name: "Free",
    price: "$0",
    priceSuffix: "/month",
    maxIssuesPerMonth: 25,
    maxAdmins: 1,
    features: [
      "Up to 25 reported issues / month",
      "1 admin seat",
      "AI categorization & priority",
      "Public issue map",
      "Email notifications",
    ],
  },
  PRO: {
    id: "PRO",
    name: "Pro",
    price: "$49",
    priceSuffix: "/month",
    maxIssuesPerMonth: null,
    maxAdmins: null,
    features: [
      "Unlimited reported issues",
      "Unlimited admin & worker seats",
      "AI categorization & priority",
      "Public issue map",
      "Email + SMS notifications",
      "Monthly PDF reports",
      "Priority support",
    ],
    stripePriceEnvVar: "STRIPE_PRICE_PRO_MONTHLY",
  },
  ENTERPRISE: {
    id: "ENTERPRISE",
    name: "Enterprise",
    price: "Contact us",
    priceSuffix: "",
    maxIssuesPerMonth: null,
    maxAdmins: null,
    features: [
      "Everything in Pro",
      "Custom domain",
      "SSO / SAML",
      "SLA & dedicated support",
      "Onboarding assistance",
    ],
  },
};

export function getPlan(plan: Plan): PlanConfig {
  return PLANS[plan];
}

export async function canCreateIssue(organizationId: string): Promise<boolean> {
  const { prisma } = await import("@/lib/prisma");
  const org = await prisma.organization.findUnique({ where: { id: organizationId }, select: { plan: true } });
  if (!org) return false;

  const limit = PLANS[org.plan].maxIssuesPerMonth;
  if (limit === null) return true;

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const count = await prisma.issue.count({
    where: { organizationId, createdAt: { gte: startOfMonth } },
  });

  return count < limit;
}
