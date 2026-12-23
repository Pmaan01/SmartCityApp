"use client";

import { useState, useTransition } from "react";
import Link from "next/link";

type Issue = {
  id: string;
  title: string;
  category: string;
  status: string;
  priority: number;
  address: string | null;
  aiSummary: string | null;
  createdAt: string;
  reportedBy: { name: string | null; image: string | null } | null;
  _count: { comments: number };
};

const STATUS_OPTIONS = ["SUBMITTED", "IN_REVIEW", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"];

const STATUS_STYLES: Record<string, string> = {
  SUBMITTED: "bg-gray-100 text-gray-600",
  IN_REVIEW: "bg-blue-100 text-blue-700",
  ASSIGNED: "bg-purple-100 text-purple-700",
  IN_PROGRESS: "bg-amber-100 text-amber-700",
  RESOLVED: "bg-green-100 text-green-700",
  CLOSED: "bg-gray-100 text-gray-400",
};

const PRIORITY_LABELS: Record<number, string> = { 1: "Low", 2: "Med", 3: "High" };

export default function WorkerDashboard({ initialIssues }: { initialIssues: Issue[] }) {
  const [issues, setIssues] = useState(initialIssues);
  const [isPending, startTransition] = useTransition();

  function updateStatus(id: string, status: string) {
    startTransition(async () => {
      await fetch(`/api/issues/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      setIssues((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)));
    });
  }

  if (issues.length === 0) {
    return (
      <div className="text-center py-20 text-gray-400">
        <div className="text-5xl mb-4">✅</div>
        <p className="text-lg font-medium text-gray-500 dark:text-gray-400">Nothing assigned to you right now</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {issues.map((issue) => (
        <div
          key={issue.id}
          className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-4"
        >
          <div className="flex items-start justify-between gap-3 mb-1.5">
            <Link href={`/issues/${issue.id}`} className="font-semibold text-gray-900 dark:text-white text-sm hover:text-indigo-600 dark:hover:text-indigo-400 transition">
              {issue.title}
            </Link>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PRIORITY_LABELS[issue.priority] === "High" ? "text-red-500" : "text-gray-400"}`}>
              {"●".repeat(issue.priority)}{"○".repeat(3 - issue.priority)} {PRIORITY_LABELS[issue.priority]}
            </span>
          </div>
          {issue.aiSummary && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">{issue.aiSummary}</p>
          )}
          <div className="flex items-center flex-wrap gap-2">
            <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-xs text-gray-400 min-w-0 flex-1">
              <span className="whitespace-nowrap">{issue.category.replace(/_/g, " ")}</span>
              {issue.address && <span className="truncate">📍 {issue.address}</span>}
              {issue._count.comments > 0 && <span className="whitespace-nowrap">{issue._count.comments} comments</span>}
            </div>
            <select
              value={issue.status}
              onChange={(e) => updateStatus(issue.id, e.target.value)}
              disabled={isPending}
              className={`text-xs font-medium px-2.5 py-1.5 rounded-full border-0 cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500 flex-shrink-0 ${STATUS_STYLES[issue.status]}`}
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s.replace("_", " ")}</option>
              ))}
            </select>
          </div>
        </div>
      ))}
    </div>
  );
}
