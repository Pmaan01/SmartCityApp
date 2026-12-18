import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PLANS } from "@/lib/plans";
import BillingPanel from "./BillingPanel";

export const dynamic = "force-dynamic";

export default async function AdminBillingPage() {
  const session = await auth();
  const organizationId = session!.user.organizationId!;

  const [organization, issuesThisMonth] = await Promise.all([
    prisma.organization.findUnique({ where: { id: organizationId } }),
    prisma.issue.count({
      where: {
        organizationId,
        createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
      },
    }),
  ]);

  const plan = PLANS[organization!.plan];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="text-xl font-bold text-white">Billing</h1>
      <BillingPanel
        currentPlan={plan}
        allPlans={Object.values(PLANS)}
        issuesThisMonth={issuesThisMonth}
        hasStripeCustomer={Boolean(organization?.stripeCustomerId)}
      />
    </div>
  );
}
