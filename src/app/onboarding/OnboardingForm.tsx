"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function OnboardingForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const codeFromLink = searchParams.get("code") ?? "";
  const [mode, setMode] = useState<"create" | "join">(codeFromLink ? "join" : "create");
  const [name, setName] = useState("");
  const [inviteCode, setInviteCode] = useState(codeFromLink);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(mode === "create" ? "/api/organizations" : "/api/organizations/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "create" ? { name } : { inviteCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
        setLoading(false);
        return;
      }
      router.push(mode === "create" ? "/admin" : "/dashboard");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="flex bg-gray-100 rounded-xl p-1 mb-6">
        <button
          type="button"
          onClick={() => { setMode("create"); setError(""); }}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
            mode === "create" ? "bg-white text-indigo-600 shadow-sm" : "text-gray-500"
          }`}
        >
          Create a city
        </button>
        <button
          type="button"
          onClick={() => { setMode("join"); setError(""); }}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
            mode === "join" ? "bg-white text-indigo-600 shadow-sm" : "text-gray-500"
          }`}
        >
          Join with code
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "create" ? (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">City or organization name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Springfield Public Works"
              required
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <p className="text-xs text-gray-400 mt-1.5">You&apos;ll be the admin for this workspace.</p>
          </div>
        ) : (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Invite code</label>
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Paste the code your admin shared"
              required
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}

        {error && <p className="text-red-500 text-sm">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full px-4 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition disabled:opacity-50"
        >
          {loading ? "Please wait..." : mode === "create" ? "Create workspace" : "Join workspace"}
        </button>
      </form>
    </div>
  );
}
