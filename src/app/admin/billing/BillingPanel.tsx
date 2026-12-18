"use client";

import { useState } from "react";
import type { PlanConfig } from "@/lib/plans";

export default function BillingPanel({
  currentPlan,
  allPlans,
  issuesThisMonth,
  hasStripeCustomer,
}: {
  currentPlan: PlanConfig;
  allPlans: PlanConfig[];
  issuesThisMonth: number;
  hasStripeCustomer: boolean;
}) {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function upgrade() {
    setLoading("checkout");
    setError("");
    const res = await fetch("/api/billing/checkout", { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not start checkout.");
      setLoading(null);
      return;
    }
    window.location.href = data.url;
  }

  async function manage() {
    setLoading("portal");
    setError("");
    const res = await fetch("/api/billing/portal", { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not open billing portal.");
      setLoading(null);
      return;
    }
    window.location.href = data.url;
  }

  const limit = currentPlan.maxIssuesPerMonth;

  return (
    <div className="space-y-6">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-gray-300">Current plan</h2>
          <span className="text-xs bg-violet-900/60 text-violet-300 px-2.5 py-1 rounded-full font-semibold">
            {currentPlan.name}
          </span>
        </div>
        <p className="text-xs text-gray-500 mb-3">
          {limit === null
            ? `${issuesThisMonth} issues reported this month · unlimited`
            : `${issuesThisMonth} / ${limit} issues reported this month`}
        </p>
        {limit !== null && (
          <div className="w-full h-1.5 bg-gray-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-violet-500 rounded-full transition-all"
              style={{ width: `${Math.min(100, (issuesThisMonth / limit) * 100)}%` }}
            />
          </div>
        )}

        {error && <p className="text-red-400 text-xs mt-3">{error}</p>}

        <div className="mt-4 flex gap-2">
          {currentPlan.id === "FREE" ? (
            <button
              onClick={upgrade}
              disabled={loading !== null}
              className="px-4 py-2 text-sm font-medium bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors disabled:opacity-50"
            >
              {loading === "checkout" ? "Redirecting…" : "Upgrade to Pro"}
            </button>
          ) : hasStripeCustomer ? (
            <button
              onClick={manage}
              disabled={loading !== null}
              className="px-4 py-2 text-sm font-medium bg-gray-800 text-gray-200 rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50"
            >
              {loading === "portal" ? "Redirecting…" : "Manage subscription"}
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        {allPlans.map((p) => (
          <div
            key={p.id}
            className={`rounded-2xl p-5 border ${
              p.id === currentPlan.id ? "border-violet-600 bg-violet-950/20" : "border-gray-800 bg-gray-900"
            }`}
          >
            <h3 className="text-sm font-semibold text-white mb-1">{p.name}</h3>
            <p className="text-xl font-bold text-white mb-3">
              {p.price}
              <span className="text-xs font-normal text-gray-500">{p.priceSuffix}</span>
            </p>
            <ul className="space-y-1.5">
              {p.features.map((f) => (
                <li key={f} className="text-xs text-gray-400 flex items-start gap-1.5">
                  <span className="text-violet-400 flex-shrink-0">✓</span>
                  {f}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
