"use client";

import { useState } from "react";
import Link from "next/link";

type Issue = {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  address: string | null;
  photoUrl: string | null;
  createdAt: string;
};

const STATUS_COLORS: Record<string, string> = {
  SUBMITTED: "bg-gray-100 text-gray-600",
  IN_REVIEW: "bg-yellow-100 text-yellow-700",
  ASSIGNED: "bg-blue-100 text-blue-700",
  IN_PROGRESS: "bg-indigo-100 text-indigo-700",
  RESOLVED: "bg-green-100 text-green-700",
  CLOSED: "bg-gray-100 text-gray-400",
};

export default function IssueList({ issues }: { issues: Issue[] }) {
  const [search, setSearch] = useState("");

  const filtered = issues.filter((i) => {
    const q = search.trim().toLowerCase();
    return !q || i.title.toLowerCase().includes(q) || i.description.toLowerCase().includes(q);
  });

  return (
    <div>
      {issues.length > 0 && (
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search your reports…"
          className="w-full mb-4 px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      )}

      {filtered.length === 0 ? (
        <p className="text-center text-gray-400 text-sm py-10">No reports match your search.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((issue) => (
            <Link
              key={issue.id}
              href={`/issues/${issue.id}`}
              className="block bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-4 flex items-start gap-4 hover:border-indigo-300 dark:hover:border-indigo-700 hover:shadow-sm transition-all group"
            >
              {issue.photoUrl && (
                <img src={issue.photoUrl} alt="" className="w-16 h-16 rounded-lg object-cover flex-shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-gray-900 dark:text-white text-sm truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{issue.title}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${STATUS_COLORS[issue.status]}`}>
                    {issue.status.replace("_", " ")}
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">{issue.description}</p>
                <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mt-2 text-xs text-gray-400 min-w-0">
                  <span className="whitespace-nowrap">{issue.category.replace("_", " ")}</span>
                  <span>·</span>
                  <span className="whitespace-nowrap">{new Date(issue.createdAt).toLocaleDateString("en-US")}</span>
                  {issue.address && (
                    <span className="truncate min-w-0 basis-full sm:basis-auto">📍 {issue.address}</span>
                  )}
                </div>
              </div>
              <svg className="w-4 h-4 text-gray-300 dark:text-gray-600 group-hover:text-indigo-400 flex-shrink-0 mt-0.5 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
