"use client";

import { useState } from "react";

type Organization = {
  id: string;
  name: string;
  slug: string;
  plan: string;
  inviteCode: string;
};

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <p className="text-xs text-gray-500 mb-1.5">{label}</p>
      <div className="flex gap-2">
        <input
          readOnly
          value={value}
          onFocus={(e) => e.target.select()}
          className="flex-1 min-w-0 bg-gray-950 border border-gray-800 text-gray-300 text-xs rounded-lg px-3 py-2 font-mono truncate"
        />
        <button
          onClick={() => {
            navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="px-3 py-2 text-xs font-medium bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700 transition-colors whitespace-nowrap"
        >
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
    </div>
  );
}

export default function SettingsForm({ organization }: { organization: Organization }) {
  const [name, setName] = useState(organization.name);
  const [org, setOrg] = useState(organization);
  const [saving, setSaving] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [saved, setSaved] = useState(false);

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/organizations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (res.ok) {
      setOrg(data.organization);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    }
    setSaving(false);
  }

  async function rotateCode() {
    if (!confirm("This invalidates the current invite link. Continue?")) return;
    setRotating(true);
    const res = await fetch("/api/organizations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rotateInviteCode: true }),
    });
    const data = await res.json();
    if (res.ok) setOrg(data.organization);
    setRotating(false);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={saveName} className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-gray-300">City / organization name</h2>
        <div className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 min-w-0 bg-gray-950 border border-gray-800 text-gray-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-violet-500"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors disabled:opacity-50"
          >
            {saving ? "Saving…" : saved ? "Saved!" : "Save"}
          </button>
        </div>
      </form>

      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-gray-300">Public issue map</h2>
        <p className="text-xs text-gray-500">
          Share this with residents — no account needed to view open issues.
        </p>
        <CopyField label="Public map link" value={`${origin}/city/${org.slug}`} />
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-gray-300">Invite your team</h2>
        <p className="text-xs text-gray-500">
          Anyone who signs in and opens this link joins your workspace as a citizen.
        </p>
        <CopyField label="Invite link" value={`${origin}/onboarding?code=${org.inviteCode}`} />
        <button
          onClick={rotateCode}
          disabled={rotating}
          className="text-xs px-3 py-1.5 rounded-lg border border-gray-700 text-gray-400 hover:text-red-400 hover:border-red-900/60 transition-all disabled:opacity-50"
        >
          {rotating ? "Rotating…" : "Rotate invite link"}
        </button>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
        <h2 className="text-sm font-semibold text-gray-300 mb-1">Plan</h2>
        <p className="text-xs text-gray-500">
          Currently on <span className="text-violet-400 font-medium">{org.plan}</span>.
        </p>
      </div>
    </div>
  );
}
