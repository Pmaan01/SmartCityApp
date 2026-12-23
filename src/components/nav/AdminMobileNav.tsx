"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";

const ITEMS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/billing", label: "Billing" },
  { href: "/map", label: "City Map" },
  { href: "/dashboard", label: "Citizen View" },
];

export default function AdminMobileNav() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative md:hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        className="w-10 h-10 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-800 hover:text-white transition-colors"
      >
        {open ? (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        )}
      </button>

      {open && (
        <div className="fixed left-0 right-0 top-[57px] z-40 bg-gray-900 border-b border-gray-800 shadow-lg">
          <nav className="flex flex-col p-2">
            {ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="px-4 py-3.5 rounded-xl text-base font-medium text-gray-300 hover:bg-gray-800 hover:text-white active:bg-gray-700 transition-colors"
              >
                {item.label}
              </Link>
            ))}
            <div className="h-px bg-gray-800 my-2" />
            <button
              onClick={() => signOut({ callbackUrl: "/" })}
              className="px-4 py-3.5 rounded-xl text-base font-medium text-red-400 hover:bg-red-950/40 active:bg-red-950 transition-colors text-left"
            >
              Sign out
            </button>
          </nav>
        </div>
      )}
    </div>
  );
}
