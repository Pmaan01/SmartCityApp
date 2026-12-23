"use client";

import { useState } from "react";

type ReportData = {
  period: string;
  summary: { total: number; resolved: number; open: number };
  byCategory: { category: string; _count: { category: number } }[];
  issues: {
    title: string;
    category: string;
    status: string;
    priority: number;
    createdAt: string;
    reportedBy: { name: string | null } | null;
  }[];
};

export default function DownloadReportButton() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/reports/pdf?month=${month}`);
      if (!res.ok) throw new Error("Failed to generate report");
      const data: ReportData = await res.json();

      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF();
      let y = 20;

      doc.setFontSize(18);
      doc.text(`Monthly Report — ${data.period}`, 14, y);
      y += 12;

      doc.setFontSize(12);
      doc.text(`Total issues: ${data.summary.total}`, 14, y);
      y += 7;
      doc.text(`Resolved: ${data.summary.resolved}`, 14, y);
      y += 7;
      doc.text(`Open: ${data.summary.open}`, 14, y);
      y += 12;

      doc.setFontSize(14);
      doc.text("By category", 14, y);
      y += 8;
      doc.setFontSize(11);
      for (const c of data.byCategory) {
        doc.text(`${c.category.replace(/_/g, " ")}: ${c._count.category}`, 14, y);
        y += 6;
      }
      y += 6;

      doc.setFontSize(14);
      doc.text("Issues this period", 14, y);
      y += 8;
      doc.setFontSize(9);
      for (const issue of data.issues) {
        if (y > 280) {
          doc.addPage();
          y = 20;
        }
        const line = `${new Date(issue.createdAt).toLocaleDateString("en-US")} — ${issue.title} (${issue.category.replace(/_/g, " ")}, ${issue.status})`;
        doc.text(line, 14, y);
        y += 6;
      }

      doc.save(`smartcity-report-${data.period}.pdf`);
    } catch {
      setError("Couldn't generate the report. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <input
        type="month"
        value={month}
        onChange={(e) => setMonth(e.target.value)}
        className="text-xs bg-gray-800 border border-gray-700 text-gray-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-violet-500"
      />
      <button
        onClick={download}
        disabled={loading}
        className="px-3 py-1.5 text-xs font-medium bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors disabled:opacity-50"
      >
        {loading ? "Generating…" : "Download PDF report"}
      </button>
      {error && <span className="text-xs text-red-400">{error}</span>}
    </div>
  );
}
