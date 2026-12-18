import Link from "next/link";
import { auth } from "@/lib/auth";
import { PLANS } from "@/lib/plans";
import Faq from "./Faq";

const STEPS = [
  { step: "1", title: "Residents report", desc: "Drop a pin on the map, describe the issue, snap a photo. Takes under a minute." },
  { step: "2", title: "AI triages instantly", desc: "Gemini reads the description, assigns a category and priority, and summarizes it for staff." },
  { step: "3", title: "Your team resolves it", desc: "Admins assign, update status, and residents get notified automatically — email or SMS." },
];

const FEATURES = [
  { icon: "📍", title: "Pin-drop reporting", desc: "Residents mark the exact location on a map — no more vague addresses." },
  { icon: "🤖", title: "AI categorization", desc: "Every report is auto-categorized and prioritized by Gemini, so nothing sits untriaged." },
  { icon: "🔔", title: "Automatic notifications", desc: "Email and SMS updates fire the moment a status changes — zero manual follow-up." },
  { icon: "🗺️", title: "Public transparency map", desc: "Share a public, no-login map of open issues with residents and build trust." },
  { icon: "🧑‍💼", title: "Admin & worker workflows", desc: "Triage, assign, and track resolution with a real operations dashboard." },
  { icon: "🔒", title: "Your own secure workspace", desc: "Every city gets an isolated workspace — your data is never visible to other customers." },
];

export default async function Home() {
  const session = await auth();

  return (
    <main className="bg-white dark:bg-gray-950">
      {/* Nav */}
      <nav className="sticky top-0 z-40 bg-white/80 dark:bg-gray-950/80 backdrop-blur-md border-b border-gray-100 dark:border-gray-800">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <span className="font-bold text-lg bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent tracking-tight">
            SmartCity
          </span>
          <div className="flex items-center gap-3">
            {session ? (
              <Link href={session.user.organizationId ? "/dashboard" : "/onboarding"} className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition">
                Go to dashboard
              </Link>
            ) : (
              <>
                <Link href="/auth/signin" className="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                  Sign in
                </Link>
                <Link href="/auth/signin" className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition">
                  Get started free
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <div className="max-w-5xl mx-auto px-6 py-20 text-center">
          <span className="inline-block text-xs font-semibold text-indigo-600 bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-300 px-3 py-1 rounded-full mb-5">
            Built for cities, HOAs & campuses
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 dark:text-white mb-5 tracking-tight">
            The civic issue platform<br className="hidden sm:block" /> for modern cities
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-300 mb-10 max-w-2xl mx-auto">
            Let residents report potholes, graffiti, and outages in seconds. AI triages every report,
            your team resolves it, and everyone gets notified automatically.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-4">
            {session ? (
              <>
                <Link href="/report" className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition">
                  Report an Issue
                </Link>
                <Link href="/dashboard" className="px-8 py-3 bg-white text-indigo-600 border border-indigo-300 rounded-xl font-semibold hover:bg-indigo-50 transition">
                  My Reports
                </Link>
              </>
            ) : (
              <>
                <Link href="/auth/signin" className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition">
                  Start free — create your city
                </Link>
                <Link href="/city/default" className="px-8 py-3 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-700 rounded-xl font-semibold hover:bg-gray-50 dark:hover:bg-gray-800 transition">
                  View a live demo map
                </Link>
              </>
            )}
          </div>
          <p className="text-xs text-gray-400">No credit card required · Free plan includes 25 reports/month</p>
        </div>
      </div>

      {/* How it works */}
      <section className="max-w-5xl mx-auto px-6 py-20">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white text-center mb-2">How it works</h2>
        <p className="text-gray-500 dark:text-gray-400 text-center mb-12">From a resident&apos;s pin drop to a resolved issue — fully automated.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          {STEPS.map((s) => (
            <div key={s.step} className="text-center">
              <div className="w-10 h-10 mx-auto mb-4 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center">
                {s.step}
              </div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-1.5">{s.title}</h3>
              <p className="text-gray-500 dark:text-gray-400 text-sm">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="bg-gray-50 dark:bg-gray-900/50 py-20">
        <div className="max-w-5xl mx-auto px-6">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white text-center mb-12">Everything your team needs</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm">
                <div className="text-3xl mb-3">{f.icon}</div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-1">{f.title}</h3>
                <p className="text-gray-500 dark:text-gray-400 text-sm">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="max-w-5xl mx-auto px-6 py-20">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white text-center mb-2">Simple, transparent pricing</h2>
        <p className="text-gray-500 dark:text-gray-400 text-center mb-12">Start free. Upgrade when your city grows.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {Object.values(PLANS).map((plan) => (
            <div
              key={plan.id}
              className={`rounded-2xl p-6 border ${
                plan.id === "PRO"
                  ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/30 shadow-md scale-105"
                  : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"
              }`}
            >
              {plan.id === "PRO" && (
                <span className="inline-block text-xs font-semibold text-white bg-indigo-600 px-2.5 py-0.5 rounded-full mb-3">
                  Most popular
                </span>
              )}
              <h3 className="font-semibold text-gray-900 dark:text-white mb-1">{plan.name}</h3>
              <p className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
                {plan.price}
                <span className="text-sm font-normal text-gray-400">{plan.priceSuffix}</span>
              </p>
              <ul className="space-y-2 mb-6">
                {plan.features.map((f) => (
                  <li key={f} className="text-sm text-gray-600 dark:text-gray-400 flex items-start gap-2">
                    <span className="text-indigo-500 flex-shrink-0">✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href="/auth/signin"
                className={`block text-center py-2.5 rounded-xl font-semibold text-sm transition ${
                  plan.id === "PRO"
                    ? "bg-indigo-600 text-white hover:bg-indigo-700"
                    : "bg-white dark:bg-gray-800 text-indigo-600 border border-indigo-300 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-gray-700"
                }`}
              >
                {plan.id === "ENTERPRISE" ? "Contact sales" : "Get started"}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-gray-50 dark:bg-gray-900/50 py-20">
        <div className="max-w-3xl mx-auto px-6">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white text-center mb-10">Frequently asked questions</h2>
          <Faq />
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 dark:border-gray-800">
        <div className="max-w-5xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="font-bold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">SmartCity</span>
          <div className="flex gap-6 text-sm text-gray-500 dark:text-gray-400">
            <Link href="/city/default" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">Live demo</Link>
            <Link href="#pricing" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">Pricing</Link>
            <Link href="/auth/signin" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">Sign in</Link>
          </div>
          <p className="text-xs text-gray-400">© {new Date().getFullYear()} SmartCity</p>
        </div>
      </footer>
    </main>
  );
}
