import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { signOut } from "@/lib/auth";
import NotificationBell from "@/components/notifications/NotificationBell";
import CitizenMobileNav from "@/components/nav/CitizenMobileNav";

const NAV_ITEMS = [
  {
    href: "/report",
    label: "Report",
    icon: (
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 4v16m8-8H4" />
      </svg>
    ),
  },
  {
    href: "/dashboard",
    label: "My Reports",
    icon: (
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
  },
  {
    href: "/map",
    label: "City Map",
    icon: (
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
      </svg>
    ),
  },
];

const WORKER_NAV_ITEM = {
  href: "/worker",
  label: "My Tasks",
  icon: (
    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
};

export default async function CitizenLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/auth/signin");
  if (!session.user.organizationId) redirect("/onboarding");

  const isWorker = ["WORKER", "ADMIN"].includes(session.user.role);
  const mobileNavItems = isWorker ? [...NAV_ITEMS, WORKER_NAV_ITEM] : NAV_ITEMS;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <nav className="sticky top-0 z-40 h-[60px] bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-100 dark:border-gray-800/60 px-3 sm:px-6">
        <div className="max-w-5xl mx-auto h-full flex items-center justify-between gap-2">

          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group min-w-0">
            <div className="w-8 h-8 flex-shrink-0 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-sm group-hover:shadow-md group-hover:shadow-indigo-200 dark:group-hover:shadow-indigo-900 transition-all duration-200">
              <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path d="M3 3a1 1 0 000 2v8a2 2 0 002 2h1v1a1 1 0 102 0v-1h2v1a1 1 0 102 0v-1h1a2 2 0 002-2V5a1 1 0 100-2H3zm11 4a1 1 0 10-2 0v4a1 1 0 102 0V7zM9 9a1 1 0 00-2 0v2a1 1 0 102 0V9z" />
              </svg>
            </div>
            <span className="font-bold text-base sm:text-lg bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent tracking-tight truncate">
              SmartCity
            </span>
            {session.user.organizationName && (
              <span className="hidden sm:inline text-xs font-medium text-gray-400 dark:text-gray-500 border-l border-gray-200 dark:border-gray-700 pl-2.5 ml-0.5 truncate max-w-[140px]">
                {session.user.organizationName}
              </span>
            )}
          </Link>

          {/* Nav links — desktop only */}
          <div className="hidden md:flex items-center gap-0.5">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-400 transition-all duration-150"
              >
                <span className="w-3.5 h-3.5">{item.icon}</span>
                {item.label}
              </Link>
            ))}
            {isWorker && (
              <Link
                href={WORKER_NAV_ITEM.href}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-400 transition-all duration-150"
              >
                <span className="w-3.5 h-3.5">{WORKER_NAV_ITEM.icon}</span>
                {WORKER_NAV_ITEM.label}
              </Link>
            )}
          </div>

          {/* User section */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 flex-shrink-0">
            <Link href="/profile" className="flex items-center gap-2 pl-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 pr-0.5 sm:pr-2 py-0.5 transition-colors">
              {session.user.image ? (
                <img
                  src={session.user.image}
                  alt=""
                  className="w-8 h-8 rounded-full ring-2 ring-indigo-100 dark:ring-indigo-900/60 shadow-sm"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white text-sm font-semibold shadow-sm">
                  {session.user.name?.[0]?.toUpperCase() ?? "?"}
                </div>
              )}
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300 hidden sm:block max-w-[80px] truncate">
                {session.user.name?.split(" ")[0]}
              </span>
            </Link>

            <NotificationBell />

            {/* Sign out — desktop only; mobile users sign out from the menu */}
            <form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }} className="hidden md:block">
              <button className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-full border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-red-200 dark:hover:border-red-900/60 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all duration-150 font-medium">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Sign out
              </button>
            </form>

            <CitizenMobileNav items={mobileNavItems} />
          </div>

        </div>
      </nav>
      {children}
    </div>
  );
}
