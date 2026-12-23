"use client";

import { useState, useTransition, useMemo } from "react";
import DownloadReportButton from "./DownloadReportButton";
import CategoryBarChart from "./CategoryBarChart";
import TrendChart from "./TrendChart";

type Issue = {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  priority: number;
  address: string | null;
  aiSummary: string | null;
  createdAt: string;
  reportedBy: { name: string | null; image: string | null } | null;
  assignedTo: { id: string; name: string | null } | null;
  _count: { comments: number };
};

type AssignableUser = { id: string; name: string | null };

const STATUS_OPTIONS = ["SUBMITTED", "IN_REVIEW", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"];

const STATUS_STYLES: Record<string, string> = {
  SUBMITTED: "bg-gray-800 text-gray-300",
  IN_REVIEW: "bg-blue-900/60 text-blue-300",
  ASSIGNED: "bg-purple-900/60 text-purple-300",
  IN_PROGRESS: "bg-amber-900/60 text-amber-300",
  RESOLVED: "bg-green-900/60 text-green-300",
  CLOSED: "bg-gray-800/60 text-gray-500",
};

const PRIORITY_COLORS: Record<number, string> = {
  1: "bg-gray-500",
  2: "bg-amber-500",
  3: "bg-red-500",
};

const PRIORITY_LABELS: Record<number, string> = { 1: "Low", 2: "Med", 3: "High" };

const CATEGORY_LABELS: Record<string, string> = {
  POTHOLE: "Pothole", STREETLIGHT: "Streetlight", GRAFFITI: "Graffiti",
  GARBAGE: "Garbage", FLOODING: "Flooding", TRAFFIC_SIGNAL: "Traffic Signal",
  SIDEWALK: "Sidewalk", PARK: "Park", NOISE: "Noise", OTHER: "Other",
};

type Stats = {
  total: number;
  submitted: number;
  inProgress: number;
  resolved: number;
  highPriority: number;
};

export default function AdminDashboard({
  initialIssues,
  stats,
  assignableUsers,
}: {
  initialIssues: Issue[];
  stats: Stats;
  assignableUsers: AssignableUser[];
}) {
  const [issues, setIssues] = useState(initialIssues);
  const [filter, setFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();

  const filtered = issues.filter((i) => {
    const statusMatch = filter === "ALL" || i.status === filter;
    const categoryMatch = categoryFilter === "ALL" || i.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const searchMatch =
      !q ||
      i.title.toLowerCase().includes(q) ||
      i.description.toLowerCase().includes(q) ||
      (i.address ?? "").toLowerCase().includes(q);
    return statusMatch && categoryMatch && searchMatch;
  });

  const categoryData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const i of issues) counts[i.category] = (counts[i.category] ?? 0) + 1;
    return Object.entries(counts).map(([category, count]) => ({ category, count }));
  }, [issues]);

  const weeklyTrend = useMemo(() => {
    const now = new Date();
    const weeks: { label: string; start: Date; count: number }[] = [];
    for (let i = 7; i >= 0; i--) {
      const start = new Date(now);
      start.setDate(now.getDate() - i * 7 - now.getDay());
      start.setHours(0, 0, 0, 0);
      weeks.push({
        label: start.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        start,
        count: 0,
      });
    }
    for (const issue of issues) {
      const created = new Date(issue.createdAt);
      for (let i = weeks.length - 1; i >= 0; i--) {
        if (created >= weeks[i].start) {
          weeks[i].count++;
          break;
        }
      }
    }
    return weeks.map(({ label, count }) => ({ label, count }));
  }, [issues]);

  async function updateStatus(id: string, status: string) {
    startTransition(async () => {
      await fetch(`/api/issues/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      setIssues((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)));
    });
  }

  async function updatePriority(id: string, priority: number) {
    startTransition(async () => {
      await fetch(`/api/issues/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priority }),
      });
      setIssues((prev) => prev.map((i) => (i.id === id ? { ...i, priority } : i)));
    });
  }

  async function updateAssignee(id: string, assignedToId: string) {
    startTransition(async () => {
      await fetch(`/api/issues/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignedToId: assignedToId || null }),
      });
      const assignee = assignableUsers.find((u) => u.id === assignedToId) ?? null;
      setIssues((prev) => prev.map((i) => (i.id === id ? { ...i, assignedTo: assignee } : i)));
    });
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-white">Issues</h1>
        <DownloadReportButton />
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {[
          { label: "Total Issues", value: stats.total, color: "text-white", bg: "bg-gray-800/60" },
          { label: "Pending", value: stats.submitted, color: "text-blue-400", bg: "bg-blue-900/20 border border-blue-900/40" },
          { label: "In Progress", value: stats.inProgress, color: "text-amber-400", bg: "bg-amber-900/20 border border-amber-900/40" },
          { label: "Resolved", value: stats.resolved, color: "text-green-400", bg: "bg-green-900/20 border border-green-900/40" },
          { label: "High Priority", value: stats.highPriority, color: "text-red-400", bg: "bg-red-900/20 border border-red-900/40" },
        ].map((s) => (
          <div key={s.label} className={`rounded-xl p-4 ${s.bg}`}>
            <p className="text-xs text-gray-500 mb-1">{s.label}</p>
            <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <TrendChart points={weeklyTrend} />
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <CategoryBarChart data={categoryData} />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-2 sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5 -mx-1 px-1 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0">
          {["ALL", ...STATUS_OPTIONS].map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap ${
                filter === s
                  ? "bg-violet-600 text-white"
                  : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white"
              }`}
            >
              {s === "ALL" ? "All" : s.replace("_", " ")}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, description or area…"
            className="text-sm sm:text-xs bg-gray-800 border border-gray-700 text-gray-300 placeholder-gray-500 rounded-lg px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-1 focus:ring-violet-500 w-full sm:w-52"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-sm sm:text-xs bg-gray-800 border border-gray-700 text-gray-300 rounded-lg px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-1 focus:ring-violet-500 w-full sm:w-auto"
          >
            <option value="ALL">All Categories</option>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Issues count */}
      <p className="text-sm text-gray-500">{filtered.length} issue{filtered.length !== 1 ? "s" : ""}</p>

      {/* Mobile card list */}
      <div className="md:hidden space-y-3" data-testid="mobile-issue-list">
        {filtered.length === 0 ? (
          <p className="text-center py-12 text-gray-600 text-sm">No issues found</p>
        ) : (
          filtered.map((issue) => (
            <div key={issue.id} className="bg-gray-900 border border-gray-800 rounded-2xl p-4">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="min-w-0">
                  <p className="font-medium text-gray-200 text-sm truncate">{issue.title}</p>
                  {issue.aiSummary && (
                    <p className="text-xs text-gray-500 truncate mt-0.5">{issue.aiSummary}</p>
                  )}
                </div>
                <div className={`w-2 h-2 rounded-full flex-shrink-0 mt-1.5 ${PRIORITY_COLORS[issue.priority]}`} />
              </div>

              <div className="flex items-center flex-wrap gap-1.5 mb-3">
                <span className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full">
                  {CATEGORY_LABELS[issue.category] ?? issue.category}
                </span>
                {issue.address && (
                  <span className="text-xs text-gray-500 truncate max-w-[180px]">📍 {issue.address}</span>
                )}
                {issue._count.comments > 0 && (
                  <span className="text-xs text-gray-600">{issue._count.comments} comment{issue._count.comments !== 1 ? "s" : ""}</span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 mb-3">
                <select
                  value={issue.status}
                  onChange={(e) => updateStatus(issue.id, e.target.value)}
                  disabled={isPending}
                  className={`text-xs font-medium px-2.5 py-2 rounded-lg border-0 cursor-pointer focus:outline-none focus:ring-1 focus:ring-violet-500 w-full ${STATUS_STYLES[issue.status]}`}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s.replace("_", " ")}</option>
                  ))}
                </select>
                <select
                  value={issue.priority}
                  onChange={(e) => updatePriority(issue.id, Number(e.target.value))}
                  disabled={isPending}
                  className="text-xs font-medium px-2.5 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 focus:outline-none focus:ring-1 focus:ring-violet-500 w-full"
                >
                  {[1, 2, 3].map((p) => (
                    <option key={p} value={p}>Priority: {PRIORITY_LABELS[p]}</option>
                  ))}
                </select>
              </div>

              <select
                value={issue.assignedTo?.id ?? ""}
                onChange={(e) => updateAssignee(issue.id, e.target.value)}
                disabled={isPending}
                className="text-xs bg-gray-800 border border-gray-700 text-gray-300 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-1 focus:ring-violet-500 w-full mb-3"
              >
                <option value="">Unassigned</option>
                {assignableUsers.map((u) => (
                  <option key={u.id} value={u.id}>Assign to {u.name ?? "Unnamed"}</option>
                ))}
              </select>

              <div className="flex items-center justify-between text-xs text-gray-500">
                <div className="flex items-center gap-1.5 min-w-0">
                  {issue.reportedBy?.image && (
                    <img src={issue.reportedBy.image} alt="" className="w-4 h-4 rounded-full flex-shrink-0" />
                  )}
                  <span className="truncate">{issue.reportedBy?.name ?? "Unknown"}</span>
                </div>
                <span className="whitespace-nowrap">
                  {new Date(issue.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Table — desktop */}
      <div className="hidden md:block bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800 text-xs text-gray-500 uppercase tracking-wider">
                <th className="text-left px-4 py-3 font-medium">Priority</th>
                <th className="text-left px-4 py-3 font-medium">Issue</th>
                <th className="text-left px-4 py-3 font-medium">Category</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-left px-4 py-3 font-medium">Assignee</th>
                <th className="text-left px-4 py-3 font-medium">Reporter</th>
                <th className="text-left px-4 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-600">No issues found</td>
                </tr>
              ) : (
                filtered.map((issue) => (
                  <tr key={issue.id} className="hover:bg-gray-800/30 transition-colors group">
                    {/* Priority */}
                    <td className="px-4 py-3">
                      <select
                        value={issue.priority}
                        onChange={(e) => updatePriority(issue.id, Number(e.target.value))}
                        className="bg-transparent text-xs font-medium focus:outline-none cursor-pointer"
                        disabled={isPending}
                      >
                        {[1, 2, 3].map((p) => (
                          <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
                        ))}
                      </select>
                      <div className={`w-1.5 h-1.5 rounded-full inline-block ml-1.5 ${PRIORITY_COLORS[issue.priority]}`} />
                    </td>

                    {/* Title */}
                    <td className="px-4 py-3 max-w-xs">
                      <p className="font-medium text-gray-200 truncate">{issue.title}</p>
                      {issue.aiSummary && (
                        <p className="text-xs text-gray-500 truncate mt-0.5">{issue.aiSummary}</p>
                      )}
                      {issue._count.comments > 0 && (
                        <span className="text-xs text-gray-600 mt-0.5 inline-block">
                          {issue._count.comments} comment{issue._count.comments !== 1 ? "s" : ""}
                        </span>
                      )}
                    </td>

                    {/* Category */}
                    <td className="px-4 py-3">
                      <span className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full">
                        {CATEGORY_LABELS[issue.category] ?? issue.category}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3">
                      <select
                        value={issue.status}
                        onChange={(e) => updateStatus(issue.id, e.target.value)}
                        disabled={isPending}
                        className={`text-xs font-medium px-2.5 py-1 rounded-full border-0 cursor-pointer focus:outline-none focus:ring-1 focus:ring-violet-500 ${STATUS_STYLES[issue.status]}`}
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>{s.replace("_", " ")}</option>
                        ))}
                      </select>
                    </td>

                    {/* Assignee */}
                    <td className="px-4 py-3">
                      <select
                        value={issue.assignedTo?.id ?? ""}
                        onChange={(e) => updateAssignee(issue.id, e.target.value)}
                        disabled={isPending}
                        className="bg-gray-800 border border-gray-700 text-xs text-gray-300 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-violet-500 cursor-pointer max-w-[130px]"
                      >
                        <option value="">Unassigned</option>
                        {assignableUsers.map((u) => (
                          <option key={u.id} value={u.id}>{u.name ?? "Unnamed"}</option>
                        ))}
                      </select>
                    </td>

                    {/* Reporter */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {issue.reportedBy?.image && (
                          <img src={issue.reportedBy.image} alt="" className="w-5 h-5 rounded-full" />
                        )}
                        <span className="text-xs text-gray-400 truncate max-w-[100px]">
                          {issue.reportedBy?.name ?? "Unknown"}
                        </span>
                      </div>
                    </td>

                    {/* Date */}
                    <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                      {new Date(issue.createdAt).toLocaleDateString("en-US", {
                        month: "short", day: "numeric", year: "numeric",
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
