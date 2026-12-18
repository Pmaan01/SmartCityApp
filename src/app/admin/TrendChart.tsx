"use client";

import { useState, useMemo } from "react";

type Point = { label: string; count: number };

const WIDTH = 600;
const HEIGHT = 140;
const PAD = 24;

export default function TrendChart({ points }: { points: Point[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const max = Math.max(1, ...points.map((p) => p.count));
  const stepX = (WIDTH - PAD * 2) / Math.max(1, points.length - 1);

  const coords = useMemo(
    () =>
      points.map((p, i) => ({
        x: PAD + i * stepX,
        y: HEIGHT - PAD - (p.count / max) * (HEIGHT - PAD * 2),
        ...p,
      })),
    [points, max, stepX]
  );

  const path = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x} ${c.y}`).join(" ");
  const areaPath = `${path} L ${coords[coords.length - 1]?.x ?? PAD} ${HEIGHT - PAD} L ${PAD} ${HEIGHT - PAD} Z`;

  function handleMove(e: React.MouseEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WIDTH;
    let closest = 0;
    let closestDist = Infinity;
    coords.forEach((c, i) => {
      const dist = Math.abs(c.x - x);
      if (dist < closestDist) {
        closestDist = dist;
        closest = i;
      }
    });
    setHoverIdx(closest);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-300">New issues, last 8 weeks</h3>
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
              <th className="font-medium pb-2">Week of</th>
              <th className="font-medium pb-2 text-right">New issues</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800">
            {points.map((p) => (
              <tr key={p.label}>
                <td className="py-1.5 text-gray-300">{p.label}</td>
                <td className="py-1.5 text-right text-gray-300 tabular-nums">{p.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="w-full h-auto"
            onMouseMove={handleMove}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <line x1={PAD} y1={HEIGHT - PAD} x2={WIDTH - PAD} y2={HEIGHT - PAD} stroke="#374151" strokeWidth={1} />
            <path d={areaPath} fill="#a78bfa" fillOpacity={0.1} stroke="none" />
            <path d={path} fill="none" stroke="#a78bfa" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            {coords.map((c, i) => (
              <circle
                key={i}
                cx={c.x}
                cy={c.y}
                r={hoverIdx === i ? 5 : 4}
                fill="#a78bfa"
                stroke="#111827"
                strokeWidth={2}
              />
            ))}
            {hoverIdx !== null && (
              <line
                x1={coords[hoverIdx].x}
                y1={PAD}
                x2={coords[hoverIdx].x}
                y2={HEIGHT - PAD}
                stroke="#4b5563"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            )}
          </svg>
          {hoverIdx !== null && (
            <div
              className="absolute bg-gray-800 border border-gray-700 text-xs text-gray-200 px-2 py-1 rounded-lg shadow-lg pointer-events-none"
              style={{
                left: `${(coords[hoverIdx].x / WIDTH) * 100}%`,
                top: `${(coords[hoverIdx].y / HEIGHT) * 100}%`,
                transform: "translate(-50%, -140%)",
              }}
            >
              {coords[hoverIdx].label}: {coords[hoverIdx].count}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
