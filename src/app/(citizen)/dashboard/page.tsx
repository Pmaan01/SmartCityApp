import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import IssueList from "./IssueList";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string; photoSkipped?: string }>;
}) {
  const session = await auth();
  const { submitted, photoSkipped } = await searchParams;

  const issues = await prisma.issue.findMany({
    where: { reportedById: session!.user.id, organizationId: session!.user.organizationId! },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-10">
      <div className="flex items-center justify-between gap-3 mb-6 sm:mb-8">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">My Reports</h1>
        <Link
          href="/report"
          className="px-3.5 sm:px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition whitespace-nowrap"
        >
          + New Report
        </Link>
      </div>

      {submitted && (
        <div className="mb-6 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-xl px-4 py-3 text-green-700 dark:text-green-400 text-sm">
          ✓ Your report was submitted! We&apos;ll notify you when there&apos;s an update.
          {photoSkipped && " (Your photo couldn't be uploaded, but the rest of the report went through.)"}
        </div>
      )}

      {issues.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <div className="text-5xl mb-4">📋</div>
          <p className="text-lg font-medium text-gray-500 dark:text-gray-400">No reports yet</p>
          <p className="text-sm mt-1">See something that needs fixing? Report it!</p>
          <Link href="/report" className="mt-4 inline-block px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition">
            Report an Issue
          </Link>
        </div>
      ) : (
        <IssueList
          issues={issues.map((i) => ({ ...i, createdAt: i.createdAt.toISOString() }))}
        />
      )}
    </div>
  );
}
