# SmartCity Service Platform 🏙️

A full-stack civic engagement application that helps residents report local issues, follow their progress, and receive updates from city administrators. The platform combines location-aware reporting, AI-assisted categorization, real-time status synchronization, and multi-channel notifications.

**Live demo:** [Open SmartCity](https://smart-city-app-git-master-pmaan01s-projects.vercel.app)  
**Source:** [Pmaan01/SmartCityApp](https://github.com/Pmaan01/SmartCityApp)

---

## Features

### For residents
- Submit an issue with a description, photo, and map location.
- Receive AI-assisted category and priority suggestions.
- Track submitted reports through a dashboard and issue timeline.
- View issue details, map locations, and comment threads.
- Receive in-app notifications and opt-in email/SMS status alerts.
- Ask the Gemini-powered assistant questions about city services.
- Browse reported issues on a public map.

### For administrators
- Review and filter submitted issues.
- Update issue status and priority.
- Trigger synchronized status updates and resident notifications.

### Platform capabilities
- Google OAuth sign-in through NextAuth.
- Firebase Storage for uploaded photos.
- Firebase Realtime Database synchronization for status updates.
- Per-channel notification preferences for email and SMS.

---

## Technology stack

| Layer | Technologies |
|---|---|
| Framework | Next.js 16 App Router |
| UI and language | React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| Authentication | NextAuth v5, Google OAuth, Prisma Adapter |
| Database | Neon serverless PostgreSQL |
| ORM | Prisma 7 with Neon adapter |
| AI | Google Gemini via `@google/generative-ai` |
| Maps | Google Maps JavaScript API, `@react-google-maps/api` |
| Realtime | Firebase Realtime Database |
| File storage | Firebase Storage |
| Email | Nodemailer with Gmail SMTP |
| SMS | Twilio |
| Hosting | Vercel |

---

## Architecture overview

```mermaid
flowchart TD
    Resident[Resident / Administrator] --> App[Next.js application]
    App --> Auth[NextAuth / Google OAuth]
    App --> API[Next.js Route Handlers]
    API --> Prisma[Prisma ORM]
    Prisma --> DB[(Neon PostgreSQL)]
    API --> Gemini[Google Gemini]
    API --> Firebase[Firebase Admin SDK]
    Firebase --> RTDB[(Realtime Database)]
    Firebase --> Storage[(Firebase Storage)]
    API --> Mail[Nodemailer / Gmail SMTP]
    API --> SMS[Twilio]
    App --> Maps[Google Maps]
```

### Main workflows

**Resident submits a report**
1. The resident enters a description and selects a location on the map.
2. An optional photo is uploaded to Firebase Storage.
3. The issue API uses Gemini to suggest a category and priority.
4. Prisma stores the report in Neon PostgreSQL.
5. The resident can follow the report from the dashboard and issue detail page.

**Administrator changes an issue status**
1. An administrator updates the status from the admin dashboard.
2. The API persists the change through Prisma.
3. Firebase Realtime Database is synchronized.
4. The notification service creates an in-app notification and sends email/SMS when the resident has enabled those channels.

---

## Getting started

### Prerequisites
- Node.js 20 or later
- npm
- A [Neon](https://neon.tech/) PostgreSQL database
- A [Firebase](https://firebase.google.com/) project with Storage and Realtime Database enabled
- A [Google Cloud](https://console.cloud.google.com/) project with OAuth, Maps JavaScript API, and Gemini API access
- Gmail SMTP app-password credentials for email
- A [Twilio](https://www.twilio.com/) account for SMS (optional)

### 1. Clone and install

```bash
git clone https://github.com/Pmaan01/SmartCityApp.git
cd SmartCityApp
npm ci
```

### 2. Configure environment variables

Create a `.env` file in the project root. Use your own credentials; never commit secrets.

```env
# Database
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DB?sslmode=require"

# Authentication
AUTH_SECRET="generate-a-long-random-secret"
AUTH_URL="http://localhost:3000"
AUTH_GOOGLE_ID="your-google-oauth-client-id"
AUTH_GOOGLE_SECRET="your-google-oauth-client-secret"

# Google Gemini
GEMINI_API_KEY="your-gemini-api-key"

# Google Maps
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY="your-google-maps-api-key"

# Firebase client configuration
NEXT_PUBLIC_FIREBASE_API_KEY="..."
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN="your-project.firebaseapp.com"
NEXT_PUBLIC_FIREBASE_DATABASE_URL="https://your-project-default-rtdb.firebaseio.com"
NEXT_PUBLIC_FIREBASE_PROJECT_ID="your-project-id"
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET="your-project.appspot.com"
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID="..."
NEXT_PUBLIC_FIREBASE_APP_ID="..."

# Firebase Admin SDK
FIREBASE_CLIENT_EMAIL="firebase-adminsdk@your-project.iam.gserviceaccount.com"
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

# Email (Gmail SMTP)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_USER="your.email@gmail.com"
SMTP_PASS="your-gmail-app-password"
EMAIL_FROM="SmartCity <your.email@gmail.com>"

# Twilio (optional)
TWILIO_ACCOUNT_SID="your-account-sid"
TWILIO_AUTH_TOKEN="your-auth-token"
TWILIO_PHONE_NUMBER="+15550000000"
```

Generate an authentication secret with:

```bash
openssl rand -base64 32
```

### 3. Prepare the database

Generate the Prisma client and apply the current Prisma schema to your development database:

```bash
npx prisma generate
npx prisma db push
```

For local development, assign the administrator role to your own account using the appropriate user record in your database. Do not use a real user's email in public documentation or source control.

### 4. Run the application

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Production build

```bash
npm run lint
npm run build
npm start
```

The build script generates the Prisma client before building the Next.js application.

---

## Project structure

The main application code is organized under `src/`:

```text
src/
├── app/
│   ├── (citizen)/       # Citizen dashboard, reports, issue details, profile
│   ├── admin/           # Administrator dashboard
│   ├── api/             # Authentication, issues, notifications, profile, uploads
│   ├── auth/             # Sign-in experience
│   └── map/              # Public issue map
├── components/
│   ├── chat/             # Gemini-powered assistant
│   ├── map/              # Location picker and issue maps
│   └── notifications/    # Notification interface
└── lib/
    ├── auth.ts
    ├── prisma.ts
    ├── firebase.ts
    ├── firebase-admin.ts
    ├── gemini.ts
    └── notifications.ts
```

---

## Deployment

The application is configured for deployment on [Vercel](https://vercel.com/).

1. Import the GitHub repository into Vercel.
2. Add the required environment variables in the Vercel project settings.
3. Set the production authentication URL.
4. Add the production callback URL to the Google OAuth client.
5. Deploy and verify database, Firebase, email, SMS, and Maps integrations.

---

## Notes

- Gemini output is used to assist categorization; administrators remain responsible for reviewing and updating issue information.
- SMS requires Twilio credentials and user opt-in.
- Keep Firebase Admin credentials, database URLs, OAuth secrets, and SMTP/Twilio credentials out of Git.
- The repository README describes the intended application flows; deployment credentials and third-party service availability are environment-specific.

## Author

**Parveen Maan** · [GitHub](https://github.com/Pmaan01) · [LinkedIn](https://www.linkedin.com/in/parveenmaan/)
