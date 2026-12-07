# EventForge

EventForge is an event-registration platform built with Next.js 15, React 19,
TypeScript, PostgreSQL, Prisma, and Auth.js.

## Requirements

- Node.js 22.12 or newer
- Docker Desktop (or local PostgreSQL 16 and Redis 7)

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set a unique `AUTH_SECRET`. Generate one
   with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`.
3. Start the local services with `docker compose up -d`.
4. Apply the database migrations with `npm run db:deploy`.
5. For local demo data only, set a unique `SEED_USER_PASSWORD` (at least 12
   characters) in `.env`, then run `npm run db:seed`. The seed email is
   configured by `SEED_USER_EMAIL`. Do not use demo seed accounts in production.
6. Start the app with `npm run dev`, then open <http://localhost:3000>.

Google OAuth and Resend email magic links are enabled when their corresponding
credentials are configured in `.env`. Email/password registration is available
by default. Passwords are hashed with bcrypt before storage.
When using Resend, set `EMAIL_FROM` to a sender address verified in your Resend
account.

### Spreadsheet response sync

Google Sheets and Excel response sync are optional. Register OAuth web
applications with these callback URLs:

- Google: `http://localhost:3000/api/integrations/spreadsheets/google/callback`
- Microsoft: `http://localhost:3000/api/integrations/spreadsheets/microsoft/callback`

Set the corresponding client ID and secret in `.env`, plus a unique
`SPREADSHEET_TOKEN_ENCRYPTION_KEY` of at least 32 characters. Use HTTPS callback
URLs for deployed environments. Connecting a provider lets an organizer create
a separate response spreadsheet for each form; new submissions are synced
automatically. Microsoft Excel sync uses OneDrive/SharePoint workbooks.

## Useful commands

| Command               | Purpose                                  |
| --------------------- | ---------------------------------------- |
| `npm run dev`         | Start the development server             |
| `npm run build`       | Create a production build                |
| `npm run lint`        | Run ESLint                               |
| `npm run typecheck`   | Run the TypeScript compiler              |
| `npm test`            | Run unit tests                           |
| `npm run db:generate` | Regenerate the Prisma client             |
| `npm run db:migrate`  | Create and apply a development migration |
| `npm run db:deploy`   | Apply committed migrations               |
| `npm run db:seed`     | Load the demo organizer and event        |

## Architecture

The app uses the App Router and server actions for mutations. Each action and
service validates untrusted input with Zod; organization services check
membership permissions before accessing team data. PostgreSQL access is
centralized through Prisma, and Prisma models include the core event,
registration, ticket, payment, check-in, messaging, and audit-log domain.
Published forms are stored as versioned JSON snapshots.

## Phase 1

The current foundation includes authentication, organization and membership
management, role-based access checks, a responsive workspace shell, dark mode,
environment validation, a Prisma schema/migration, local Docker services, and a
demo seed.

## Phase 8

The platform includes security headers, public submission rate limiting,
input validation, role checks, CSV formula protection, privacy export/deletion,
Docker deployment assets, GitHub Actions CI, Playwright smoke tests, PWA
check-in support, and a standalone Next.js build.

Run the Playwright suite with `npm run test:e2e`. Install browsers once in a
new environment with `npx playwright install chromium`.
