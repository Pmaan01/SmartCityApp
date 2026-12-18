import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import WorkerDashboard from "./WorkerDashboard";

export const dynamic = "force-dynamic";

export default async function WorkerPage() {
  const session = await auth();
  if (!session) redirect("/auth/signin");
  if (!session.user.organizationId) redirect("/onboarding");
  if (!["WORKER", "ADMIN"].includes(session.user.role)) redirect("/dashboard");

  const issues = await prisma.issue.findMany({
    where: { organizationId: session.user.organizationId, assignedToId: session.user.id },
    include: {
      reportedBy: { select: { name: true, image: true } },
      _count: { select: { comments: true } },
    },
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
  });

  const serialized = issues.map((i) => ({
    ...i,
    createdAt: i.createdAt.toISOString(),
    updatedAt: i.updatedAt.toISOString(),
  }));

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">My Assigned Issues</h1>
      <p className="text-gray-500 dark:text-gray-400 text-sm mb-8">
        Issues assigned to you across {session.user.organizationName}.
      </p>
      <WorkerDashboard initialIssues={serialized} />
    </div>
  );
}
