"use client";

import { useState } from "react";

const QUESTIONS = [
  {
    q: "How is my city's data kept separate from others?",
    a: "Every city gets its own isolated workspace. Issues, residents, and reports are scoped to your organization and are never visible to other customers.",
  },
  {
    q: "Do residents need to create an account?",
    a: "To submit a report, yes — it takes one click with Google sign-in. But anyone can view your public issue map with no account at all.",
  },
  {
    q: "What happens if we go over the Free plan's limit?",
    a: "You'll be prompted to upgrade to Pro. Nothing is deleted — you just won't be able to submit new reports until the next month or until you upgrade.",
  },
  {
    q: "Can we invite our whole team?",
    a: "Yes. Admins can share an invite link from Settings — anyone who opens it and signs in joins your workspace instantly.",
  },
];

export default function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {QUESTIONS.map((item, i) => (
        <div key={item.q} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
          <button
            onClick={() => setOpen(open === i ? null : i)}
            className="w-full flex items-center justify-between px-5 py-4 text-left"
          >
            <span className="font-medium text-gray-900 dark:text-white text-sm">{item.q}</span>
            <span className={`text-gray-400 transition-transform ${open === i ? "rotate-45" : ""}`}>+</span>
          </button>
          {open === i && (
            <p className="px-5 pb-4 text-sm text-gray-500 dark:text-gray-400">{item.a}</p>
          )}
        </div>
      ))}
    </div>
  );
}
