# SmartCity — CLAUDE.md

Multi-tenant SaaS for civic issue reporting. Each city/municipality/HOA is its own **Organization** with isolated data, billing, and an invite-based team. Citizens drop a map pin to report an issue, Gemini auto-categorizes and prioritizes it, admins triage on a dashboard with analytics, workers resolve assigned issues, and citizens get SMS/email notifications on status changes. A public per-org map and a marketing/pricing landing page exist for selling the product to new city customers.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16.2.9 (App Router, Turbopack) |
| Auth | NextAuth v5 beta (Google OAuth, database sessions via `PrismaAdapter`) |
| Database | PostgreSQL via Neon (serverless) |
| ORM | Prisma 7 with `@prisma/adapter-neon` |
| Billing | Stripe (Checkout, Customer Portal, webhooks) |
| Validation | Zod |
| File Storage | Firebase Storage (Admin SDK server-side) |
| Real-time | Firebase Realtime Database |
| AI | Google Gemini 2.0 Flash (`@google/generative-ai`) |
| Maps | Google Maps (`@react-google-maps/api`) |
| SMS | Twilio |
| Email | Nodemailer (SMTP via Resend) |
| PDF reports | jsPDF (client-side, dynamically imported) |
| Testing | Vitest (unit, mocked Prisma/auth) + Playwright (e2e) |
| Styling | Tailwind CSS v4 |

---

## Multi-tenancy model

**One `Organization` per `User`, via a direct nullable FK** — not a many-to-many membership table. This is a deliberate v1 simplification: a citizen belongs to exactly one city.

- `User.organizationId` is **nullable permanently**. NextAuth's `PrismaAdapter.createUser()` creates a bare user row on first Google sign-in with no knowledge of organizations — it would throw if the column were required. A user with `organizationId: null` is mid-onboarding.
- `Issue.organizationId` is **required**. Issues are only ever created by a user who has already completed onboarding (see below), so there's no equivalent null-state to support.
- `src/middleware.ts` and the `(citizen)`/`admin` layouts redirect any authenticated user with `organizationId === null` to `/onboarding`.
- **Onboarding** (`/onboarding` + `OnboardingForm.tsx`): a new user either creates an org (`POST /api/organizations`, caller becomes `ADMIN`) or joins one with an invite code (`POST /api/organizations/join`, caller becomes `CITIZEN`). The join form accepts a prefilled `?code=` query param from an invite link.
- **Tenant isolation is enforced at every read/write**, not just by role. This was the most important fix made when multi-tenancy was introduced — the original single-tenant code had real cross-tenant leaks (see Common Pitfalls). The rule: any query touching `Issue`, `Comment`, or aggregate stats must filter/check `organizationId === session.user.organizationId`, and any lookup-by-id must 404 (not 403) on a cross-org match to avoid confirming the record exists.
- **Public per-org map** (`/city/[slug]`): no auth required, scoped to one org's non-closed issues by slug; 404s via `notFound()` if the slug doesn't exist. This is a sellable feature in itself (cities can give residents a no-login map). `/map` remains the authenticated, own-org-only view.
- **Admin settings** (`/admin/settings`): rename the org, view the public map link and invite link, rotate the invite code (invalidates the old one).

---

## Billing (Stripe)

- `src/lib/plans.ts` — `PLANS: Record<Plan, PlanConfig>`: `FREE` (25 issues/mo, 1 admin seat), `PRO` ($49/mo, unlimited, maps to `STRIPE_PRICE_PRO_MONTHLY`), `ENTERPRISE` (contact us, no self-serve checkout). `canCreateIssue(organizationId)` checks the calling org's plan limit against its issue count for the current calendar month before allowing a new report.
- `src/lib/stripe.ts` — **lazy singleton**, not a top-level `export const stripe = new Stripe(...)`. See Common Pitfalls for why.
- `POST /api/billing/checkout` — admin-only; creates a Stripe Checkout session for the Pro plan; returns 501 if Stripe isn't configured.
- `POST /api/billing/portal` — creates a Stripe Customer Portal session so an admin can manage/cancel their subscription.
- `POST /api/billing/webhook` — handles `checkout.session.completed` (set plan `PRO` + store `stripeCustomerId`/`stripeSubscriptionId`/`subscriptionStatus`), `customer.subscription.updated` (sync status), `customer.subscription.deleted` (downgrade to `FREE`).
- `/admin/billing` + `BillingPanel.tsx` — current plan, usage bar vs. the plan's issue limit, Upgrade/Manage buttons, plan comparison cards.
- Hitting the Free plan's monthly issue limit returns **402** from `POST /api/issues` with an upgrade-prompt message, surfaced verbatim in `ReportForm.tsx`'s error state.

---

## Project Structure

```
src/
  app/
    (citizen)/              # Route group (no URL segment) — requires auth + org
      dashboard/             # User's reported issues (IssueList.tsx: search/filter)
      report/                # Multi-step issue report form
      profile/               # Name/phone/notification-preference settings
      worker/                # WORKER/ADMIN-only: issues assigned to the signed-in user
      issues/[id]/           # Issue detail (ownership + org check before render)
      layout.tsx             # Navbar, org badge, onboarding redirect, role-based nav links
    admin/                   # ADMIN-only route group
      page.tsx + AdminDashboard.tsx  # Triage dashboard: filters, search, analytics charts
      billing/               # Plan, usage, upgrade/manage
      settings/              # Org rename, invite link, invite-code rotation
      CategoryBarChart.tsx, TrendChart.tsx  # Inline SVG charts (see Analytics below)
      DownloadReportButton.tsx              # Client-side PDF export via jsPDF
      layout.tsx             # ADMIN role + org check
    api/
      auth/[...nextauth]/    # NextAuth route handler
      organizations/         # Create/get/patch org; join/ sub-route for invite codes
      billing/               # checkout, portal, webhook
      chat/                  # Gemini chatbot endpoint (auth + rate-limited)
      issues/                # CRUD for issues, org-scoped
      reports/pdf/           # Aggregate stats endpoint, org-scoped
      upload/                # Firebase file upload endpoint (type/size/filename validated)
      notifications/         # In-app notification bell feed
      profile/                # Profile read/update
      health/                 # DB connectivity check
      test-auth/              # Dev/e2e-only fixture login route — see Common Pitfalls
    city/[slug]/             # Public, no-auth, per-org issue map
    onboarding/               # Create-or-join-org flow (OnboardingForm.tsx)
    auth/signin/              # Google sign-in page
    map/                      # Authenticated, own-org issue map
    layout.tsx                # Root layout (font, ChatBot — always rendered; see Common Pitfalls)
    page.tsx                  # SaaS marketing landing page (hero, pricing from lib/plans, FAQ)
    Faq.tsx                   # Client accordion component for the landing page
  components/
    chat/ChatBot.tsx          # Floating AI chatbot; self-gates visibility via client session fetch
    map/LocationPicker.tsx    # Map click-to-pin location picker
    notifications/NotificationBell.tsx  # Polls /api/notifications every 30s
  lib/
    auth.ts                  # NextAuth config; session carries organizationId/Name/Slug/Plan
    plans.ts                 # Plan definitions + canCreateIssue()
    stripe.ts                # Lazy Stripe client singleton
    validation.ts            # Zod schemas for all API request bodies
    rate-limit.ts            # In-memory per-process rate limiter (not multi-instance-safe)
    firebase-admin.ts, firebase.ts, gemini.ts, notifications.ts, prisma.ts
  middleware.ts               # Edge auth guard for protected routes
  types/index.ts               # Shared TypeScript types
prisma/
  schema.prisma               # Organization, User, Issue, Comment, Notification, NextAuth tables
  seed.ts                     # Demo org + users + 12 sample issues (npm run db:seed)
prisma.config.ts               # Prisma v7 config (schema path, datasource)
.env.example                   # Full env var reference (gitignore has an exception for this file)
```

---

## Database Schema (`prisma/schema.prisma`)

### Enums

- **`Role`** — `CITIZEN | ADMIN | WORKER`
- **`IssueStatus`** — `SUBMITTED → IN_REVIEW → ASSIGNED → IN_PROGRESS → RESOLVED | CLOSED`
- **`IssueCategory`** — `POTHOLE | STREETLIGHT | GRAFFITI | GARBAGE | FLOODING | TRAFFIC_SIGNAL | SIDEWALK | PARK | NOISE | OTHER`
- **`NotificationChannel`** — `EMAIL | SMS`
- **`Plan`** — `FREE | PRO | ENTERPRISE`

### Models

- **`Organization`** — `name`, `slug` (unique, used in `/city/[slug]`), `plan` (default `FREE`), `stripeCustomerId?`, `stripeSubscriptionId?`, `subscriptionStatus?`, `inviteCode` (unique, default `cuid()`, rotatable). Has many `users` and `issues`.
- **`User`** — citizen/admin/worker account; `role`, `phone`, notification preferences, `organizationId` **nullable**; relations to reported/assigned issues.
- **`Account`** / **`Session`** / **`VerificationToken`** — NextAuth adapter tables.
- **`Issue`** — core entity; `title`, `description`, `category`, `status`, `priority` (1–3), `lat`/`lng`, `address`, `photoUrl`, `aiSummary`, `organizationId` **required**; belongs to `reporter`, optionally `assignedTo`.
- **`Comment`** — text comment on an issue by a user.
- **`Notification`** — log of sent notifications; linked to issue + user; `channel` (EMAIL/SMS) and `message`.

Both `User.organizationId` and `Issue.organizationId` are indexed (`@@index([organizationId])`) since every scoped query filters on them.

### Migrating safely with existing data

When adding a required FK to a table that already has rows: push the column as nullable first, run a one-off backfill script to populate it (create a default org, assign existing rows), then tighten to required and push again. Don't use `--accept-data-loss` for a purely additive change (new table + nullable column) — it isn't needed and the classifier will flag it as destructive.

---

## `prisma.config.ts`

Prisma v7 config format (replaces inline datasource url in schema). Points `schema` to `prisma/schema.prisma` and `migrations` to `prisma/migrations`. Sets `DATABASE_URL` from env for the PostgreSQL Neon connection.

---

## `src/lib/prisma.ts`

### `prisma` (singleton export)
Creates a single `PrismaClient` instance with the `@prisma/adapter-neon` adapter using `neonConfig` (WebSocket for connection pooling). In development, attaches the instance to `global` to survive hot reloads. In production, creates a fresh instance per cold start. A standalone script (e.g. a one-off migration/seed script) that isn't run through Next.js must replicate this pattern itself (`dotenv/config` + `PrismaNeon` adapter) rather than instantiating a bare `new PrismaClient()` — see `prisma/seed.ts`.

---

## `src/lib/auth.ts`

NextAuth v5 configuration, database session strategy.

### `authConfig`
- Uses `PrismaAdapter` to store sessions/accounts in the database
- Registers the **Google OAuth** provider via `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`
- Sets `useSecureCookies: false` (allows HTTP in local dev)
- **`session` callback** — loads the DB `User` row (including its `organizationId`), then if present looks up the `Organization` and attaches `organizationId`, `organizationName`, `organizationSlug`, `organizationPlan` onto `session.user` alongside `id`, `role`, `phone`. All four org fields are `null` for a user who hasn't onboarded yet.

### `auth`, `signIn`, `signOut` (named exports)
Re-exported from NextAuth for use in server components, layouts, and API routes.

---

## `src/lib/plans.ts`

### `PLANS`
`Record<Plan, PlanConfig>` — each entry has a display name, price, `issueLimit` (`null` = unlimited), `adminSeatLimit`, and for `PRO`, `stripePriceEnvVar: "STRIPE_PRICE_PRO_MONTHLY"`.

### `getPlan(plan)`
Looks up a `PlanConfig` by enum value.

### `canCreateIssue(organizationId) → Promise<boolean>`
Counts the org's issues created since the start of the current calendar month and compares against its plan's `issueLimit`. Dynamically imports `@/lib/prisma` to avoid an import cycle. Called from `POST /api/issues` before creating a new issue; a `false` result produces a 402 response.

---

## `src/lib/stripe.ts`

### `stripeConfigured() → boolean`
`Boolean(process.env.STRIPE_SECRET_KEY)` — used to short-circuit billing routes with a 501 in local/demo environments with no Stripe keys set.

### `getStripe() → Stripe`
Lazily constructs and memoizes a single `Stripe` client on first call. **Must stay lazy** — see Common Pitfalls.

---

## `src/lib/validation.ts`

Zod schemas used by every API route that accepts a body: `createIssueSchema`, `updateIssueSchema`, `createCommentSchema`, `updateProfileSchema`, `createOrganizationSchema`, `joinOrganizationSchema`. `formatZodError(error)` turns a `ZodError` into a flat `{ message }` string for the 400 response body. Routes parse with `schema.safeParse(body)` and return `formatZodError` on failure rather than throwing.

---

## `src/lib/rate-limit.ts`

### `rateLimit(key, limit, windowMs) → boolean`
Simple in-memory `Map`-based fixed-window limiter. Returns `true` if the call is allowed, `false` if the key has exceeded `limit` calls within `windowMs`. **Not safe across multiple serverless instances** — each cold-started instance has its own `Map`. Good enough as an abuse guard for a single Vercel deployment but not a hard security boundary; don't rely on it to enforce plan limits (that's `canCreateIssue`).

### `clientKey(req)`
Builds a rate-limit key namespacing by a caller-supplied prefix plus either the user id or IP, e.g. `` `chat:${session.user.id}` ``, `` `create-issue:${userId}` ``, `` `join-org:${userId}` ``.

Applied to: `/api/chat` (20/60s), issue creation (10/60s), org-join (5/60s).

---

## `src/lib/firebase.ts`

Firebase **client-side** SDK initialization. `app` initializes using `NEXT_PUBLIC_FIREBASE_*` env vars, guarded by `getApps()`. `db` exports the Realtime Database instance (used for live issue status pushes). `storage` exports the client Storage instance (uploads normally go through the Admin SDK server-side instead).

---

## `src/lib/firebase-admin.ts`

Firebase **server-side** Admin SDK initialization. Builds a `ServiceAccount` from `NEXT_PUBLIC_FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` (`.replace(/\\n/g, "\n")` unescapes the PEM key). `initializeApp()` runs once, guarded by `getApps().length`. `adminStorage` (export) is used by `/api/upload`.

---

## `src/lib/gemini.ts`

Google Generative AI integration using `gemini-2.0-flash`.

### `genAI`
Singleton `GoogleGenerativeAI` client initialized with `GEMINI_API_KEY`.

### `chatWithGemini(history, userMessage) → Promise<string>`
Multi-turn chat with a `SYSTEM_PROMPT` constraining Gemini to a Smart City assistant role. `history` is `{ role: "user" | "model", parts: [{ text }] }[]` passed from the client each call (stateless server).

### `categorizeIssue(description) → Promise<{ category, priority, summary }>`
Classifies free-text into one of the 10 `IssueCategory` values, a `priority` (1–3), and a one-sentence summary. Strips markdown code fences before `JSON.parse()`.

---

## `src/lib/notifications.ts`

### `notifyStatusChange(issue, newStatus)`
Looks up the reporter's email/phone, builds `"Your issue 'X' status changed to Y"`, sends via Nodemailer (email) and Twilio (SMS, only if the reporter has a `phone` **and** `notificationSms` enabled), and saves a `Notification` row logging the channel/message. In-app notifications are read via `GET /api/notifications` (polled by `NotificationBell.tsx` every 30s) and marked read via `PATCH /api/notifications`.

---

## `src/middleware.ts`

Next.js Edge Middleware. Wraps NextAuth's `auth()` to inspect `req.auth` on protected paths:
- `/dashboard`, `/report`, `/map`, `/profile`, `/onboarding`, `/issues`, `/worker` — redirect to `/auth/signin` if no session.
- `/admin` — additionally redirects to `/dashboard` if session exists but `role !== "ADMIN"`.

`config.matcher` limits execution to these path prefixes; `/`, `/city/[slug]`, `/auth/signin`, and all `/api/*` routes are not intercepted here (API routes do their own `auth()` checks server-side — defense in depth, not duplication for its own sake).

---

## API Routes

### `src/app/api/auth/[...nextauth]/route.ts`
Exports `GET`/`POST` from NextAuth.

### `src/app/api/organizations/route.ts`
- `POST` — creates an org (slugifies the name, appends a numeric suffix on collision), sets the caller as `ADMIN` of it. Requires an authenticated session with no existing org.
- `GET` — returns the caller's current org (for the settings page).
- `PATCH` — admin-only: rename, and/or `rotateInviteCode` (new `randomUUID()`).

### `src/app/api/organizations/join/route.ts`
`POST` — validated by `joinOrganizationSchema`, rate-limited. Looks up the org by `inviteCode`, sets the caller's `organizationId` and role to `CITIZEN`.

### `src/app/api/billing/checkout/route.ts`, `.../portal/route.ts`, `.../webhook/route.ts`
See Billing section above.

### `src/app/api/upload/route.ts`
`POST` — authenticated file upload to Firebase Storage. Validates `file.type.startsWith("image/")`, caps size at 10MB, strips non-alphanumeric characters from the extension before building the storage path (`issues/{userId}/{timestamp}.{ext}`) to prevent path-traversal-shaped names. Calls `makePublic()` and returns `{ url }`.

### `src/app/api/chat/route.ts`
`POST` — requires auth (401 otherwise), rate-limited per-user, proxies `{ message, history }` to `chatWithGemini`. Returns a friendly 429 on Gemini rate-limit, 500 on other errors.

### `src/app/api/issues/route.ts`
- `GET` — requires `session.user.organizationId`; lists that org's issues (optionally filtered by `status`/`category`/`userId`), ordered `createdAt DESC`, always includes `reporter`.
- `POST` — requires auth; validates body with `createIssueSchema`; calls `canCreateIssue()` and returns 402 if the org is over its plan's monthly limit; calls `categorizeIssue(description)`; creates the `Issue` with `organizationId` from the session; notifies the reporter; rate-limited per-user.

### `src/app/api/issues/[id]/route.ts`
- `GET` — **requires auth** and 404s if `issue.organizationId !== session.user.organizationId`. (Originally this endpoint was fully public with no auth check at all — a cross-tenant PII leak. Treat any future change here as security-sensitive.)
- `PATCH` — looks up the existing issue first and 404s on an org mismatch *before* applying any update. Accepts a subset of `{ status, assignedToId, priority, notes }` (validated by `updateIssueSchema`); if `assignedToId` is provided, verifies that user belongs to the same org (400 "Invalid assignee" otherwise). On a status change, calls `notifyStatusChange` and pushes a Firebase Realtime Database update to `issues/{id}`.

### `src/app/api/issues/[id]/comments/route.ts`
`POST` — validated by `createCommentSchema`; 404s if the parent issue's org doesn't match the caller's.

### `src/app/api/reports/pdf/route.ts`
`GET` — all three aggregate queries (total/resolved-this-month, by-category group-by) are scoped by `session.user.organizationId`. Consumed by `DownloadReportButton.tsx`, not called directly by users.

### `src/app/api/notifications/route.ts`
`GET` — the caller's notifications + unread count. `PATCH` — marks all as read.

### `src/app/api/profile/route.ts`
`GET`/`PUT` — read/update `name`, `phone`, `notificationEmail`, `notificationSms`; validated by `updateProfileSchema`.

### `src/app/api/health/route.ts`
`GET` — runs `prisma.$queryRaw\`SELECT 1\``, returns `{status:"ok"}` or 503. Use this for uptime checks, not a DB-heavy query.

### `src/app/api/test-auth/route.ts`
**Dev/e2e-only** fixture login used by `src/tests/e2e/global.setup.ts`. Upserts a dedicated "Playwright Test City" organization (slug `playwright-test`) and always sets `organizationId`/`role: "CITIZEN"` on both create and update paths, so the test user is deterministically past onboarding before any spec runs. Must stay disabled/unreachable in a real production deployment (guard it behind `NODE_ENV` or remove the route for prod builds if this becomes a real customer-facing deploy).

---

## Pages & Layouts

### `src/app/layout.tsx` — Root Layout
Synchronous server component (not async — see Common Pitfalls). Sets up the Geist font, `antialiased`/`min-h-full` on `<body>`, renders `<ChatBot />` unconditionally on every page. `ChatBot` self-gates its own visibility.

### `src/app/page.tsx` — Marketing Landing Page
Sticky nav, hero with dual CTAs (create a city / view `/city/default` as a live demo), "how it works", a 6-item feature grid, a pricing section driven live from `lib/plans.ts` (so plan price/limit changes don't require touching the landing page), an FAQ accordion (`Faq.tsx`, client component), footer. Authenticated visitors still see personalized quick-links instead of the signed-out hero.

### `src/app/auth/signin/page.tsx`
Client component; "Continue with Google" via `signIn("google")`; `callbackUrl` → `/dashboard`.

### `src/app/onboarding/page.tsx` + `OnboardingForm.tsx`
Server page redirects away if there's no session or the user already has an org. Client form: "Create a city" / "Join with code" tabs; the join tab prefills from a `?code=` query param. Uses `useSearchParams`, so the page needs `export const dynamic = "force-dynamic"` — this does **not** force other static pages dynamic; it's scoped to this route only.

### `src/app/city/[slug]/page.tsx`
Public, no-auth. 404s via `notFound()` if the org slug doesn't resolve. Reuses `PublicMap` from `src/app/map/PublicMap.tsx`.

### `src/app/(citizen)/layout.tsx`
Redirects to `/auth/signin` if no session, to `/onboarding` if `organizationId` is null. Shows the org name as a badge near the logo. Nav: Report, My Reports, City Map, and (conditionally, for `WORKER`/`ADMIN` roles) My Tasks → `/worker`.

### `src/app/(citizen)/dashboard/page.tsx` + `IssueList.tsx`
Server page fetches the user's own issues scoped by both `reporterId` and `organizationId` (the latter is defense-in-depth since a user only ever has one org). `IssueList.tsx` is a client component adding a title/description search filter over the fetched issues.

### `src/app/(citizen)/report/page.tsx` + `ReportForm.tsx`
Three-step wizard (details → map pin via `LocationPicker` → optional photo). `handleSubmit` uploads the photo first if present, then `POST /api/issues`; on a non-OK response it parses the JSON error body and surfaces the server's actual message (e.g. the 402 plan-limit message) instead of a generic string.

### `src/app/(citizen)/issues/[id]/page.tsx`
Issue detail. **Must** check `issue.organizationId === session.user.organizationId` and `notFound()` otherwise — this page originally had zero ownership check.

### `src/app/(citizen)/profile/page.tsx`
Client page: display name, phone, email-notification and SMS-notification toggles. `PUT /api/profile` to save.

### `src/app/(citizen)/worker/page.tsx` + `WorkerDashboard.tsx`
`WORKER`/`ADMIN` only (citizens redirected to `/dashboard`). Lists issues where `assignedToId = session.user.id`; status-update dropdown, no access to org settings/billing.

### `src/app/admin/layout.tsx`
Redirects to `/onboarding` if no org, to `/dashboard` if session exists but `role !== "ADMIN"`. Shows org name; nav includes Settings and Billing.

### `src/app/admin/page.tsx` + `AdminDashboard.tsx`
All data queries scoped by `organizationId`. Dashboard has: category + text-search filters over title/description; an Analytics section (see below) above the Filters row; a "Download Report" button.

### `src/app/admin/billing/page.tsx` + `BillingPanel.tsx`
Current plan, usage bar against the plan's issue limit, Upgrade (→ Checkout) / Manage (→ Portal) buttons, plan comparison cards.

### `src/app/admin/settings/page.tsx` + `SettingsForm.tsx`
Rename org; copy public map link (`/city/[slug]`) and invite link (`/onboarding?code=...`); rotate invite code behind a `confirm()` guard (invalidates the old code).

### `src/app/map/page.tsx` — Authenticated Org Map
Requires session + org (redirects otherwise); fetches that org's non-closed issues; renders `<PublicMap>`.

### `src/app/map/PublicMap.tsx` — Issue Map
Client component, Google Maps. `LIBRARIES` constant defined at module scope (see Common Pitfalls). Category filter pills, priority-colored circle markers (gray/amber/red, size scales with priority), `InfoWindow` on click, fixed legend, centers on first issue or defaults to New York City.

---

## Admin Analytics (`AdminDashboard.tsx`)

Built per the `dataviz` skill's procedure (form → color → validated palette → marks → hover → accessibility pass), not a charting library — plain inline SVG/HTML.

### `CategoryBarChart.tsx`
Horizontal bar chart, single validated hue (`bg-violet-400`, checked against the `#111827` dark surface with `validate_palette.js`). Hover tooltip + "View as table" toggle for accessibility.

### `TrendChart.tsx`
SVG line/area chart of new issues per week over the last 8 weeks. Violet stroke/fill (`#a78bfa`), crosshair + nearest-point hover tooltip, "View as table" toggle.

### `DownloadReportButton.tsx`
Month picker; fetches `/api/reports/pdf?month=...`, dynamically imports `jspdf` (client-only — keeps it out of the server bundle), builds a text-based PDF (summary stats, by-category breakdown, paginated issue list via `doc.addPage()` past `y > 280`), calls `doc.save()`.

If you add another chart here, re-invoke the `dataviz` skill first — don't copy color choices by eye.

---

## Components

### `src/app/(citizen)/report/ReportForm.tsx`
See Pages section above.

### `src/components/map/LocationPicker.tsx`
Same `LIBRARIES` module-scope pattern as `PublicMap.tsx` (must match exactly — the Maps loader is a singleton). On map click, reverse-geocodes to a human address via the Geocoder API, falling back to a `"Lat: X, Lng: Y"` string if geocoding fails/isn't enabled. Calls `onChange(lat, lng, address)`.

### `src/components/chat/ChatBot.tsx`
Fixed bottom-right chat bubble. Fetches `/api/auth/session` client-side on mount and renders nothing (`return null`) if there's no signed-in user — this is what lets the root layout stay synchronous/static while still hiding the bubble from anonymous visitors. `/api/chat` independently requires auth server-side regardless of UI state, so this gating is a UX nicety, not the security boundary. `send()` posts `{ message, history }` to `/api/chat`, appends the reply or `data.error`.

### `src/components/notifications/NotificationBell.tsx`
Polls `GET /api/notifications` every 30s; opens a dropdown with recent notifications, status-colored dots, relative timestamps, a link into the issue; marks all read (`PATCH`) on open if there were unread ones.

---

## Testing

- **Unit** (`npm run test`, Vitest) — API route handlers tested via `next-test-api-route-handler`, with `prisma` and `auth` mocked via `vi.mock`. Mocked sessions must include `organizationId` or org-scoped queries will silently filter everything out / tenant-check branches will misfire. Any route with an ownership pre-check (e.g. `PATCH /api/issues/[id]`) needs its `prisma.*.findUnique` pre-check mocked in `beforeEach`, separately from the main mutation mock.
- **E2E** (`npm run test:e2e`, Playwright) — `global.setup.ts` logs in through `/api/test-auth` (see that route's note above) before specs run.

---

## Environment Variables

All secrets live in `.env` (gitignored; `.env.example` is explicitly un-ignored so the template ships in the repo). Copy real values to Vercel's Environment Variables panel for production.

```env
# Database
DATABASE_URL=""                          # Neon PostgreSQL connection string

# Auth
AUTH_SECRET=""                           # Random secret for JWT/session signing
AUTH_URL=""                              # Full app URL (https://your-app.vercel.app)
NEXTAUTH_URL=""                          # Same as AUTH_URL
AUTH_GOOGLE_ID=""                        # Google OAuth client ID
AUTH_GOOGLE_SECRET=""                    # Google OAuth client secret

# Google Maps
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=""       # Maps JavaScript API key

# Firebase (client)
NEXT_PUBLIC_FIREBASE_API_KEY=""
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=""
NEXT_PUBLIC_FIREBASE_PROJECT_ID=""
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=""
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=""
NEXT_PUBLIC_FIREBASE_APP_ID=""
NEXT_PUBLIC_FIREBASE_DATABASE_URL=""     # Realtime Database URL

# Firebase Admin (server)
FIREBASE_CLIENT_EMAIL=""                 # Service account client_email
FIREBASE_PRIVATE_KEY=""                  # Service account private_key (include full PEM)

# Gemini AI
GEMINI_API_KEY=""                        # Google AI Studio or Cloud Console API key

# Twilio (SMS)
TWILIO_ACCOUNT_SID=""
TWILIO_AUTH_TOKEN=""
TWILIO_PHONE_NUMBER=""                   # E.164 format e.g. +14284362074

# Email (SMTP)
SMTP_HOST=""                             # e.g. smtp.resend.com
SMTP_PORT=""                             # e.g. 465
SMTP_USER=""                             # e.g. resend
SMTP_PASS=""                             # SMTP password / Resend API key
EMAIL_FROM=""                            # Sender address

# Stripe (billing)
STRIPE_SECRET_KEY=""                     # sk_test_... / sk_live_...
STRIPE_WEBHOOK_SECRET=""                 # whsec_... from the Stripe CLI or dashboard webhook config
STRIPE_PRICE_PRO_MONTHLY=""              # price_... for the Pro plan's recurring price
```

See `.env.example` for the canonical, always-up-to-date copy of this list.

---

## Common Pitfalls

- **Tenant isolation is the single most security-sensitive area of this codebase.** Any new query over `Issue`/`Comment`/aggregate stats must filter by `organizationId`, and any lookup-by-id must 404 on a cross-org match (not 403 — a 403 confirms the record exists in someone else's org). The original single-tenant code had a fully public `GET /api/issues/[id]` and a citizen issue-detail page with no ownership check at all; don't reintroduce either pattern.
- **`User.organizationId` is nullable on purpose** — don't "fix" it to required. NextAuth's adapter creates users with no org, and the onboarding flow is what fills it in afterward. `Issue.organizationId` is correctly required since issues can't exist pre-onboarding.
- **`src/lib/stripe.ts` must stay a lazy singleton.** A top-level `export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "")` throws `Error: Neither apiKey nor config.authenticator provided` at module-eval/build time whenever `STRIPE_SECRET_KEY` is empty (e.g. local dev without Stripe configured) — Stripe's constructor rejects an empty string outright. Always call `getStripe()` lazily inside the request handler, and gate self-serve billing UI/routes on `stripeConfigured()`.
- **Don't make the root layout (`src/app/layout.tsx`) async / call `auth()` in it.** Doing so broke static optimization on unrelated routes (`/_not-found`, `/auth/signin` flipped from `○` static to `ƒ` dynamic in the build output) for the sake of conditionally rendering `<ChatBot />`. Keep the root layout synchronous and render `<ChatBot />` unconditionally; gate its visibility client-side inside the component instead (it already does this via a client-side session fetch).
- **`/api/test-auth` is a dev/e2e-only fixture.** It upserts a dedicated test organization and always assigns a role/org so Playwright specs don't get redirected into `/onboarding`. Never let this route run against a real customer's production data.
- **`FIREBASE_PRIVATE_KEY` format** — must be `KEY="-----BEGIN PRIVATE KEY-----\n..."` in `.env` (dotenv format, not JSON). `.replace(/\\n/g, "\n")` unescapes the literal `\n` sequences.
- **`LIBRARIES` constant** — must be defined outside the component at module scope in both `LocationPicker.tsx` and `PublicMap.tsx`. A new array reference on each render causes the Google Maps loader to reload the script.
- **Prisma on Vercel** — the build script is `"prisma generate && next build"` so Vercel generates the Prisma client before compilation. After any `schema.prisma` change, run `npx prisma generate` locally too, or standalone scripts (seed/migration) will throw `Cannot read properties of undefined` on the new model.
- **A standalone Prisma script needs the Neon adapter, not a bare `new PrismaClient()`.** Mirror `src/lib/prisma.ts`: import `"dotenv/config"`, construct `new PrismaNeon({ connectionString: process.env.DATABASE_URL! })`. `prisma/seed.ts` is the reference example.
- **Gemini model** — use `gemini-2.0-flash`; `gemini-1.5-flash` was removed from the v1beta API and returns 404.
- **Auth URLs** — `AUTH_URL` and `NEXTAUTH_URL` must match the deployed domain exactly, and that domain must be in the Google Cloud Console OAuth authorized redirect URIs list.
- **New API route with a request body?** Add a Zod schema in `src/lib/validation.ts` and validate with `safeParse` rather than reading `body.x` untyped — every existing route does this now; don't regress to untyped reads.
- **Rate limiting is per-process, in-memory** (`src/lib/rate-limit.ts`). It resets on every cold start and doesn't share state across serverless instances. Fine as an abuse guard; don't treat it as authoritative plan-limit enforcement (`canCreateIssue` + the database is authoritative for that).
