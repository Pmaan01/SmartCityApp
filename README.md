# 🏙️ SmartCity

A multi-tenant SaaS platform for civic issue reporting — cities, HOAs, and campuses each
get their own isolated workspace where residents report issues, AI triages them, staff
resolve them, and everyone gets notified automatically. Built with Next.js 16, Prisma, and
Google Gemini.

> **Live demo:** [smart-city-app.vercel.app](https://smart-city-app-git-master-pmaan01s-projects.vercel.app) · try the public map at `/city/demo` after seeding

---

## ✨ Features

### Multi-tenant workspaces
- Every organization ("city") is fully isolated — issues, residents, and reports never cross tenant boundaries
- **Onboarding** — new users create their own city workspace or join one via an invite link
- **Public map** at `/city/[slug]` — share your city's open issues with residents, no login required
- **Billing** — Free / Pro / Enterprise plans with Stripe Checkout and a self-serve customer portal

### For Citizens
- **Report issues** — submit photos, pin the location on a map, get AI-generated category and priority
- **Track reports** — dashboard with live status badges and search over your own reports
- **Issue detail page** — map pin, AI analysis card, comment thread, and progress timeline
- **Notification bell** — in-app badge with dropdown, auto-marks read on open
- **Email & SMS alerts** — opt-in notifications on every status change
- **Profile & settings** — display name, phone number, per-channel notification toggles
- **AI Chatbot** — Gemini-powered assistant for city service questions (signed-in users)

### For Admins & Workers
- **Admin dashboard** — filterable, searchable table of all city issues with inline status + priority dropdowns
- **Analytics** — issues-by-category and weekly trend charts, each with a table-view fallback
- **Monthly PDF reports** — generated client-side from live data
- **Worker view** (`/worker`) — a focused list of issues assigned to you
- **Org settings** — rename your workspace, share/rotate the invite link
- **Instant citizen notification** — status change → Firebase real-time sync + email/SMS fires automatically

### Platform & security
- Google OAuth sign-in with welcome email on first login
- AI auto-categorisation — pothole, flooding, graffiti, streetlight, and more
- Firebase photo uploads with server-side Admin SDK, validated for type and size
- Every API route checks tenant ownership — an org can never read or modify another org's data
- Rate-limited issue creation, chat, and invite-code attempts

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.2 (App Router, Turbopack) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4 |
| Auth | NextAuth v5 beta · Google OAuth · PrismaAdapter |
| Database | Neon PostgreSQL (serverless) |
| ORM | Prisma 7 · PrismaNeon driver adapter |
| Billing | Stripe Checkout + Customer Portal + webhooks |
| Validation | Zod |
| AI | Google Gemini 2.0 Flash (`@google/generative-ai`) |
| Maps | Google Maps JS API (`@react-google-maps/api`) |
| Realtime | Firebase Realtime Database (Admin SDK server-side) |
| Storage | Firebase Storage · Firebase Admin SDK |
| Email | Nodemailer · SMTP |
| SMS | Twilio |
| PDF export | jsPDF (client-side) |
| Testing | Vitest (unit) · Playwright (e2e) |
| Deployment | Vercel |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- [Neon](https://neon.tech) PostgreSQL database
- [Firebase](https://firebase.google.com) project (Storage + Realtime Database enabled)
- [Google Cloud](https://console.cloud.google.com) project with OAuth 2.0 credentials, Maps JavaScript API, and the Generative Language API enabled
- An SMTP provider (Gmail App Password, Resend, etc.)
- [Twilio](https://twilio.com) account *(optional — for SMS)*
- [Stripe](https://stripe.com) account *(optional — for billing; the app runs fine on the Free plan without it)*

### Installation

```bash
git clone https://github.com/Pmaan01/SmartCityApp.git
cd SmartCityApp
npm install
cp .env.example .env   # then fill in your values
```

See `.env.example` for the full list of environment variables.

### Database Setup

```bash
npx prisma db push      # apply schema to your database
npx prisma generate     # generate the Prisma client
npm run db:seed         # optional: creates a "Demo City" org with sample issues
```

### Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), sign in with Google, and create your
city workspace from the onboarding screen — you become its admin automatically.

To try the seeded demo data without signing in: `/city/demo`.

### Testing

```bash
npm run test          # unit tests (Vitest)
npm run test:e2e      # end-to-end tests (Playwright)
npm run test:all      # both
```

---

## 📁 Project Structure

```
src/
├── app/
│   ├── (citizen)/            # Citizen/worker-facing pages (auth-protected, org-scoped)
│   │   ├── layout.tsx        # Sticky navbar, notification bell, role-aware nav
│   │   ├── dashboard/        # My Reports list with search
│   │   ├── report/           # Issue submission form
│   │   ├── issues/[id]/      # Issue detail + comment thread
│   │   ├── worker/           # Issues assigned to the current worker
│   │   └── profile/          # Settings + notification preferences
│   ├── admin/                # Admin dashboard, analytics, settings, billing (ADMIN only)
│   ├── onboarding/           # Create or join an organization
│   ├── city/[slug]/          # Public, no-login issue map per organization
│   ├── api/
│   │   ├── auth/             # NextAuth [...nextauth] handler
│   │   ├── issues/           # GET · POST issues; PATCH · GET [id]; POST comments
│   │   ├── organizations/    # POST create; POST join; GET · PATCH settings
│   │   ├── billing/          # Stripe checkout, portal, webhook
│   │   ├── notifications/    # GET in-app list; PATCH mark-all-read
│   │   ├── profile/          # GET · PUT user profile
│   │   ├── reports/pdf/      # Aggregate stats for the client-side PDF report
│   │   ├── health/           # Liveness check
│   │   └── upload/           # Firebase Storage upload
│   ├── auth/signin/          # Custom Google sign-in page
│   └── page.tsx              # Marketing landing page (hero, pricing, FAQ)
├── components/
│   ├── chat/                 # Gemini chatbot floating widget (signed-in only)
│   ├── map/                  # LocationPicker (report form) · IssueMap (detail)
│   └── notifications/        # NotificationBell (polls every 30 s)
└── lib/
    ├── auth.ts               # NextAuth config · org/role on the session
    ├── prisma.ts             # PrismaNeon singleton
    ├── plans.ts              # Plan definitions + usage limits
    ├── stripe.ts              # Lazy Stripe client
    ├── validation.ts          # Zod schemas for API input
    ├── rate-limit.ts          # In-memory per-key rate limiter
    ├── firebase.ts            # Firebase client SDK init
    ├── firebase-admin.ts      # Firebase Admin SDK (Storage + Realtime DB)
    ├── gemini.ts              # Gemini chat + issue categorisation
    ├── notifications.ts       # sendEmail · sendSMS · notifyStatusChange
    └── email-templates.ts     # Responsive HTML email templates
prisma/
├── schema.prisma          # Organization, User, Issue, Comment, Notification
└── seed.ts                # Demo organization + sample issues
```

---

## 🏢 Multi-tenancy model

Every `User` and `Issue` belongs to exactly one `Organization` (a deliberate v1
simplification — one workspace per user, not a many-to-many membership table). A new
Google sign-in with no organization is routed to `/onboarding`, where they either:

- **Create a workspace** — they become its `ADMIN`, with a unique slug (`/city/your-slug`)
  and a rotatable invite code, or
- **Join one** — pasting an admin's invite link sets their `organizationId` and role to `CITIZEN`

Every query that touches issues, comments, or reports filters by the caller's
`organizationId`, and `issues/[id]` additionally re-checks ownership before returning or
mutating a record — a city can never see or edit another city's data, even by guessing an ID.

---

## 🗺 Key Flows

### Citizen reports an issue
1. Fills form → picks map location → optionally attaches photo
2. Photo uploads to Firebase Storage (validated: images only, max 10MB)
3. `POST /api/issues` → checked against the plan's monthly limit → Gemini categorises
   the description → Prisma saves to Neon, scoped to the reporter's organization
4. Redirect to `/dashboard` with success banner

### Admin updates status
1. Selects new status in Admin Dashboard dropdown
2. `PATCH /api/issues/[id]` → ownership re-checked → Prisma updates DB → Firebase
   Realtime DB synced (Admin SDK)
3. `notifyStatusChange` runs in parallel:
   - **In-app** notification created (always)
   - **Email** sent if `notificationEmail = true`
   - **SMS** sent via Twilio if `notificationSms = true` and a phone number is saved

### Billing
1. Admin clicks **Upgrade to Pro** on `/admin/billing` → `POST /api/billing/checkout`
   creates a Stripe Checkout session
2. On success, Stripe's `checkout.session.completed` webhook sets the org's plan to `PRO`
3. Admin can manage or cancel anytime via **Manage subscription** → Stripe Customer Portal

---

## ☁️ Deploying to Vercel

1. Push to GitHub and import the repo at [vercel.com/new](https://vercel.com/new)
2. Add all env vars from `.env.example` in **Settings → Environment Variables**
3. Set `AUTH_URL` (and `NEXTAUTH_URL`) to your Vercel production URL
4. Add the callback URL to your Google OAuth client's allowed redirect URIs:
   ```
   https://your-app.vercel.app/api/auth/callback/google
   ```
5. If using Stripe, add a webhook endpoint pointing at
   `https://your-app.vercel.app/api/billing/webhook` for the `checkout.session.completed`,
   `customer.subscription.updated`, and `customer.subscription.deleted` events
6. Click **Deploy** — `prisma generate` runs automatically via the build script

---

## 📄 License

MIT
