import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AdminDashboard from "./AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await auth();
  const organizationId = session!.user.organizationId!;

  const [issues, total, submitted, inProgress, resolved, highPriority, staff] = await Promise.all([
    prisma.issue.findMany({
      where: { organizationId },
      include: {
        reportedBy: { select: { name: true, image: true } },
        assignedTo: { select: { id: true, name: true } },
        _count: { select: { comments: true } },
      },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    }),
    prisma.issue.count({ where: { organizationId } }),
    prisma.issue.count({ where: { organizationId, status: { in: ["SUBMITTED", "IN_REVIEW"] } } }),
    prisma.issue.count({ where: { organizationId, status: { in: ["ASSIGNED", "IN_PROGRESS"] } } }),
    prisma.issue.count({ where: { organizationId, status: "RESOLVED" } }),
    prisma.issue.count({ where: { organizationId, priority: 3, status: { notIn: ["RESOLVED", "CLOSED"] } } }),
    prisma.user.findMany({
      where: { organizationId, role: { in: ["WORKER", "ADMIN"] } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const serialized = issues.map((i) => ({
    ...i,
    createdAt: i.createdAt.toISOString(),
    updatedAt: i.updatedAt.toISOString(),
  }));

  return (
    <AdminDashboard
      initialIssues={serialized}
      stats={{ total, submitted, inProgress, resolved, highPriority }}
      assignableUsers={staff}
    />
  );
}
