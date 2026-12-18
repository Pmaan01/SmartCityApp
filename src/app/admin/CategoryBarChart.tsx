"use client";

import { useState } from "react";

const CATEGORY_LABELS: Record<string, string> = {
  POTHOLE: "Pothole", STREETLIGHT: "Streetlight", GRAFFITI: "Graffiti",
  GARBAGE: "Garbage", FLOODING: "Flooding", TRAFFIC_SIGNAL: "Traffic Signal",
  SIDEWALK: "Sidewalk", PARK: "Park", NOISE: "Noise", OTHER: "Other",
};

export default function CategoryBarChart({ data }: { data: { category: string; count: number }[] }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);

  const sorted = [...data].filter((d) => d.count > 0).sort((a, b) => b.count - a.count);
  const max = Math.max(1, ...sorted.map((d) => d.count));

  if (sorted.length === 0) {
    return <p className="text-sm text-gray-500">No issues yet to chart.</p>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-300">Issues by category</h3>
        <button
          onClick={() => setShowTable((v) => !v)}
          className="text-xs text-gray-500 hover:text-gray-300 transition-colors underline"
        >
          {showTable ? "View chart" : "View as table"}
        </button>
      </div>

      {showTable ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-gray-500">
              <th className="font-medium pb-2">Category</th>
              <th className="font-medium pb-2 text-right">Count</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800">
            {sorted.map((d) => (
              <tr key={d.category}>
                <td className="py-1.5 text-gray-300">{CATEGORY_LABELS[d.category] ?? d.category}</td>
                <td className="py-1.5 text-right text-gray-300 tabular-nums">{d.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="space-y-2.5">
          {sorted.map((d) => (
            <div
              key={d.category}
              className="relative flex items-center gap-3"
              onMouseEnter={() => setHovered(d.category)}
              onMouseLeave={() => setHovered(null)}
            >
              <span className="text-xs text-gray-400 w-28 flex-shrink-0 truncate text-right">
                {CATEGORY_LABELS[d.category] ?? d.category}
              </span>
              <div className="flex-1 flex items-center gap-2">
                <div
                  className="h-4 rounded-full bg-violet-400 transition-opacity"
                  style={{
                    width: `${Math.max(4, (d.count / max) * 100)}%`,
                    opacity: hovered === null || hovered === d.category ? 1 : 0.5,
                  }}
                />
                <span className="text-xs text-gray-400 tabular-nums">{d.count}</span>
              </div>
              {hovered === d.category && (
                <div className="absolute left-28 -top-7 bg-gray-800 border border-gray-700 text-xs text-gray-200 px-2 py-1 rounded-lg shadow-lg z-10">
                  {CATEGORY_LABELS[d.category] ?? d.category}: {d.count}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
