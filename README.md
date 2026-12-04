# Mini-LMS: Student Consultation Portal

A lightweight, full-stack Learning Management System (**Mini-LMS**) for booking and managing student consultations, built with **Next.js 16 (App Router)**, **TypeScript (`strict`)**, and **Supabase (PostgreSQL, Auth, SSR, Row-Level Security)**.

**At a glance:** the UI calls Route Handlers under `app/api/**`. Each handler verifies the Supabase user and role, validates input with Zod, and calls a service that runs under the user's JWT. PostgreSQL RLS is the final data boundary. There are no Server Actions and no service-role key in the app.

---

## Quick Start

**Prerequisites:** Node.js 20+, npm, and Docker Desktop running. The Supabase CLI is fetched by `npx`; no global install is needed.

```bash
npm ci                      # installs the locked dependency versions
npx supabase start          # first run pulls Docker images and takes a few minutes
npx supabase db reset       # applies migrations and loads the demo data
cp .env.example .env.local
# Paste the API URL and Publishable key from `npx supabase status` into .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with `student@minilms.test` or `admin@minilms.test`; the password for both is `Password123!`. The full account list is [below](#seeded-demo-accounts).

### What to try in two minutes

1. As the student, book a consultation, mark it complete, then incomplete, reschedule it, and cancel it.
2. Switch to the **List** view to see the status filters and sorting.
3. Sign out and sign in as the admin. You land straight on **All consultations**, which is read-only by design, and can switch to **My schedule** in the header.
4. As the student, open `/admin` directly or call `GET /api/admin/consultations`. Both are blocked (redirect and `403`).

> **No Docker?** Use a hosted Supabase project: run `npx supabase link --project-ref <ref>` and `npx supabase db push`, then set the same two environment variables. The demo seed data is local-only. In the hosted project's Auth settings, turn off email confirmation for this demo, then sign up and use the admin-promotion SQL below.

---

## Table of Contents

- [Quick Start](#quick-start)
- [What to try in two minutes](#what-to-try-in-two-minutes)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Local Setup Instructions](#local-setup-instructions)
- [Seeded Demo Accounts](#seeded-demo-accounts)
- [Implementation Summary](#implementation-summary)
- [API Endpoints](#api-endpoints)
- [Database Migrations & Schema](#database-migrations--schema)
- [Key Design Decisions, Justifications & Assumptions](#key-design-decisions-justifications--assumptions)
- [Scope and Trade-offs](#scope-and-trade-offs)
- [Security & Scalability Overview](#security--scalability-overview)
- [Verification & Testing](#verification--testing)
- [Future Improvements](#future-improvements)

---

## Features

- **Authentication**: Email/password sign-up, sign-in, password reset, and sign-out via Supabase Auth + `@supabase/ssr` HTTP-only cookie sessions.
- **Student Dashboard (`/dashboard`)**:
  - **Calendar + Agenda View (default)**: Interactive Monday-first monthly calendar with status-coded session chips, clickable dates, collapsible status groups (`Scheduled`, `Completed`, `Cancelled`), and one-click date pre-filling when booking onto a future day.
  - **List View**: Full paginated chronological list with status filters (`All`, `Scheduled`, `Completed`, `Cancelled`) and sorting (`Newest first` / `Earliest first`).
  - **Consultation Booking**: Book a consultation with First Name, Last Name, Reason, and local Date/Time (validated for future dates and stored in UTC).
  - **Consultation Management**: Mark individual consultations complete/incomplete, reschedule upcoming consultations, and cancel upcoming consultations (with confirmation).
  - **Calendar Export (`.ics`)**: Download an RFC 5545 `.ics` file for all scheduled consultations or any individual session to import into Google Calendar, Apple Calendar, or Outlook.
- **Admin View (`/admin`)**:
  - Read-only, system-wide directory of all consultations across all students.
  - Server-side search (by student name or reason), status filtering, sorting, and pagination.
  - Protected at three layers: Server Component guard, API Route guard (`403` for students), and PostgreSQL Row-Level Security (RLS).

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16.5 (App Router) |
| Language | TypeScript (`strict: true`) |
| Database & Auth | Supabase PostgreSQL, `@supabase/supabase-js`, `@supabase/ssr` |
| Validation | Zod v4 (`zod`) |
| Styling & UI | Tailwind CSS + shadcn/ui primitives + native HTML `<dialog>` & `<details>` |
| Testing | Vitest (`vitest`) |

Only two npm packages were added beyond the Next.js + Supabase starter template (`zod` for runtime request/query validation and `vitest` for unit testing). The only database extension is `pg_trgm`, enabled in migration 3 for admin search indexes.

---

## Local Setup Instructions

### Prerequisites

- **Node.js** 20+ and **npm**
- **Docker Desktop** (or compatible Docker runtime) running locally for the Supabase CLI stack
- No global Supabase CLI install is needed; the commands below use `npx`.

### 1. Install dependencies

```bash
npm ci
```

> `npm ci` installs the exact versions in `package-lock.json`, keeping Next.js and Supabase reproducible. Use `npm install` if you prefer.

### 2. Start the local Supabase stack & apply migrations

This repository includes the full Supabase configuration (`supabase/config.jsonc`), SQL migrations (`supabase/migrations/`), and reproducible demo seed data (`supabase/seed.sql`).

```bash
npx supabase start
npx supabase db reset
```

> `npx supabase db reset` recreates the local database, applies all migrations in order, and loads the demo accounts and sample consultations from `supabase/seed.sql`. The first `npx supabase start` pulls Docker images and can take a few minutes.

### 3. Configure environment variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Then populate `.env.local` using the **API URL** and **Publishable key** printed by `npx supabase status`:

```env
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-local-publishable-key>
```

> **Note:** No `SUPABASE_SERVICE_ROLE_KEY` is required by the Next.js application at runtime. All server-side database queries execute under the authenticated user's JWT so PostgreSQL RLS policies remain active on every request.

### 4. Run the application

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Unauthenticated visitors are redirected straight to `/auth/login`; signed-in students go to `/dashboard` and admins go to `/admin`.

### Special Notes on Local Auth

- In `supabase/config.jsonc`, `auth.email.enable_confirmations` is set to `false`, so new accounts receive a session immediately (no email confirmation step).
- Local Supabase Studio is available at `http://127.0.0.1:54323` and Mailpit (for password reset emails) at `http://127.0.0.1:54324`.

---

## Seeded Demo Accounts

All seeded accounts share the password: **`Password123!`**

| Role | Email | Notes |
| --- | --- | --- |
| **Student** | `student@minilms.test` | 3 sample consultations (`scheduled`, `completed`, `cancelled`) |
| **Student** | `alex@minilms.test` | 2 sample consultations (`scheduled`, `completed`); useful for verifying cross-student isolation |
| **Admin** | `admin@minilms.test` | Has access to both `/dashboard` (own schedule) and `/admin` (read-only view across all 5 consultations) |

You can also sign up with any new email at `/auth/sign-up`; the database trigger automatically assigns the `'student'` role.

To promote any user to Admin in local SQL (via Supabase Studio or `psql`):

```sql
update public.user_roles
set role = 'admin'
where user_id = '<auth-user-uuid>';
```

---

## Implementation Summary

### Project Structure

```text
app/
├── page.tsx                                  # Auth-aware redirect (/dashboard, /admin, or /auth/login)
├── layout.tsx                                # Inter font, metadata, theme provider
├── auth/                                     # Login, sign-up, forgot/update password, OTP confirm, sign-out route
├── (protected)/
│   ├── layout.tsx                            # Server auth guard + AppHeader shell
│   ├── dashboard/page.tsx                    # Student dashboard (SSR initial month load)
│   └── admin/page.tsx                        # Admin read-only page (server role guard)
└── api/
    ├── me/route.ts                           # GET current user + role
    ├── consultations/
    │   ├── route.ts                          # GET student list/range, POST new booking
    │   ├── ics/route.ts                      # GET RFC 5545 .ics export (all or single)
    │   └── [id]/
    │       ├── reschedule/route.ts           # PATCH reschedule a scheduled consultation
    │       ├── completion/route.ts           # PATCH mark complete / incomplete
    │       └── cancel/route.ts               # POST soft-cancel a scheduled consultation
    └── admin/
        └── consultations/route.ts            # GET system-wide paginated/searchable list
components/
├── lms/                                      # BrandMark, AuthShell, AppHeader
├── consultations/                            # Calendar, AgendaPanel, Row, StatusBadge, Dialogs
└── ui/                                       # shadcn/ui primitives + native <dialog> ModalDialog
lib/
├── api/                                      # Uniform JSON envelopes, JSON parser, Origin CSRF check
├── auth/                                     # getAuthContext, requireUser, requireAdmin
├── consultations/                            # Zod schemas, state transitions, service, calendar, .ics
└── supabase/                                 # Browser client, SSR server client, session proxy
supabase/
├── config.jsonc                              # Local Supabase CLI config
├── migrations/
│   ├── 202612040001_roles_and_rbac.sql       # app_role enum, user_roles, trigger, is_admin(), RLS
│   ├── 202612040002_consultations.sql        # consultation_status, consultations, constraints, indexes, RLS
│   └── 202612040003_scalability.sql          # pg_trgm indexes for admin search, RLS initplan
└── seed.sql                                  # Demo users + sample consultations
types/
├── database.types.ts                         # Generated from local PostgreSQL schema via Supabase CLI
└── consultations.ts                          # Shared API & UI TypeScript contracts
scripts/
├── benchmark.sql                             # 100k-row scalability benchmark (rolled back)
└── benchmark.mjs                             # Docker wrapper for `npm run benchmark`
```

---

## API Endpoints

All mutations and interactive data fetches use **Next.js Route Handlers** under `app/api/` (no custom Server Actions) and return consistent JSON envelopes with `Cache-Control: no-store, max-age=0`:

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/me` | Authenticated | Returns the signed-in user's ID, email, and role |
| `GET` | `/api/consultations` | Student / Admin (own rows) | Lists own consultations with `status`, `sort`, `page`, `limit`, and optional UTC `from`/`to` range + index-only status counts |
| `POST` | `/api/consultations` | Student / Admin | Creates a new consultation (`firstName`, `lastName`, `reason`, future ISO `scheduledAt`) |
| `PATCH` | `/api/consultations/[id]/reschedule` | Owner only | Reschedules a `scheduled` consultation to a new future datetime |
| `PATCH` | `/api/consultations/[id]/completion` | Owner only | Toggles completion (`{ completed: boolean }`) between `scheduled` and `completed` |
| `POST` | `/api/consultations/[id]/cancel` | Owner only | Soft-cancels a `scheduled` consultation (`status = 'cancelled'`, sets `cancelled_at`) |
| `GET` | `/api/consultations/ics` | Owner only | Exports scheduled consultations (or `?id=<uuid>`) as an RFC 5545 `.ics` file |
| `GET` | `/api/admin/consultations` | **Admin only** | System-wide read-only consultation list with `search`, `status`, `sort`, `page`, `limit` |

---

## Database Migrations & Schema

Migrations live in `supabase/migrations/` and run automatically on `npx supabase db reset`:

### 1. `202612040001_roles_and_rbac.sql`

- **`public.app_role` enum**: `'student' | 'admin'`
- **`public.user_roles` table**: `user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`, `role public.app_role NOT NULL DEFAULT 'student'`, `created_at`, `updated_at`.
- **`public.handle_new_user()` trigger**: Runs `AFTER INSERT ON auth.users` (`SECURITY DEFINER`, `SET search_path = ''`) to insert a default `'student'` role row for every newly registered user.
- **`public.is_admin()` helper**: `STABLE SECURITY DEFINER` function (`SET search_path = ''`) checking whether `auth.uid()` has `'admin'` in `public.user_roles`, preventing RLS self-recursion.
- **Least-privilege grants + RLS**: `authenticated` users only have `SELECT` on `public.user_roles`, scoped strictly to their own row (`user_id = (select auth.uid())`). `INSERT`, `UPDATE`, and `DELETE` are revoked from `anon` and `authenticated`, and `EXECUTE` on `public.is_admin()` is revoked from `public` and `anon`, preventing role self-promotion or unauthenticated probing even through direct PostgREST calls.

### 2. `202612040002_consultations.sql`

- **`public.consultation_status` enum**: `'scheduled' | 'completed' | 'cancelled'`
- **`public.consultations` table**:
  - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
  - `student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
  - `first_name text NOT NULL` (trimmed length 1–100)
  - `last_name text NOT NULL` (trimmed length 1–100)
  - `reason text NOT NULL` (trimmed length 1–1000)
  - `scheduled_at timestamptz NOT NULL` (UTC)
  - `status public.consultation_status NOT NULL DEFAULT 'scheduled'`
  - `completed_at timestamptz NULL`, `cancelled_at timestamptz NULL`
  - `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`
- **Integrity constraint (`consultations_status_timestamps_chk`)**: Enforces valid status/timestamp pairings directly in PostgreSQL (`scheduled` requires both timestamps null; `completed` requires `completed_at` non-null and `cancelled_at` null; `cancelled` requires `cancelled_at` non-null and `completed_at` null).
- **Indexes**:
  - `idx_consultations_student_scheduled (student_id, scheduled_at DESC)` powers both student pagination and Calendar month-range queries (`from`/`to`).
  - `idx_consultations_scheduled_at (scheduled_at DESC)` powers Admin chronological listing.
  - `idx_consultations_status_scheduled (status, scheduled_at DESC)` powers Admin status-filtered lists.
- **RLS policies & grants**:
  - `DELETE` is revoked from `authenticated` (cancellations are always soft-cancels).
  - A combined `SELECT` policy lets students read their own rows (`student_id = (select auth.uid())`) and admins read every row (`public.is_admin()`).
  - `INSERT` and `UPDATE` policies allow only `student_id = (select auth.uid())`, with **no** admin `UPDATE` policy on other students' rows; read-only Admin access is enforced at the database layer as well as in the API.

### 3. `202612040003_scalability.sql`

- **Student status-count index**: adds `idx_consultations_student_status (student_id, status)` for the dashboard's parallel zero-row `HEAD` status counts and status-filtered student lists.
- **Admin search indexes**: enables `pg_trgm` and adds GIN trigram indexes on `first_name`, `last_name`, and `reason`. The admin multi-token search uses `ILIKE '%token%'` across those columns, so the indexes keep it index-backed as the table grows.
- **RLS initplan**: recreates the consultations `SELECT` policy with `(select public.is_admin())`. Postgres evaluates the admin check once per query as an InitPlan.

---

## Key Design Decisions, Justifications & Assumptions

1. **API-first over Server Actions**
   - Every create, reschedule, completion toggle, cancel, list, search, and `.ics` export operation runs through explicit Route Handlers in `app/api/`. This aligns with the brief, produces clean REST-like HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `422`), makes endpoints straightforward to test and monitor, and decouples the UI from database logic.
2. **RBAC via `public.user_roles` + PostgreSQL RLS + Server Guards**
   - Roles live in the write-protected `public.user_roles` table. Supabase `user_metadata` is user-editable via `supabase.auth.updateUser()`, so it is not safe for authorisation.
   - Access is enforced in depth: Server Components redirect non-admins away from `/admin`, API routes verify roles via `requireAdmin()` backed by `supabase.auth.getUser()`, and PostgreSQL RLS enforces data isolation and Admin read-only boundaries even against direct PostgREST calls.
3. **Soft cancellation & explicit state machine**
   - Cancelling sets `status = 'cancelled'` and records `cancelled_at`; rows are never hard-deleted, so student history and Admin visibility are preserved.
   - State transitions (`lib/consultations/transitions.ts`) are validated in the service layer, guarded by conditional `.eq("status", ...)` updates to prevent race conditions, and backed by PostgreSQL `CHECK` constraints:
     - Only `scheduled` consultations can be rescheduled or cancelled.
     - `scheduled` ↔ `completed` can be toggled freely; `cancelled` consultations cannot be toggled, rescheduled, or re-cancelled (`409 Conflict`).
4. **Booking schema kept strictly focused**
   - Per the brief, bookings store only First Name, Last Name, Reason, and Datetime (plus ownership, status, and audit timestamps). Datetimes are entered in the user's browser time zone, validated to be in the future, converted to UTC ISO-8601 on submission, stored as `timestamptz`, and rendered back in the viewer's local time zone.
   - Each `.ics` export assumes a default 30-minute consultation duration so events import cleanly into external calendar apps without adding extra columns to the booking form.
5. **Admins can also test student booking flows**
   - An Admin user can switch between **My schedule** (`/dashboard`) and **All consultations** (`/admin`), while RLS still prevents Admins from modifying any other student's consultation rows.
6. **Password policy stated, not scored**
   - Supabase Auth is the authority (`auth.minimum_password_length: 8` in `supabase/config.jsonc`). The client mirrors that number in `lib/auth/password-policy.ts`, so the rule appears as inline help instead of failing after submit.
   - 8 is the NIST SP 800-63B floor for subscriber-chosen passwords. The rule is length-only, with no composition requirements.
   - There is deliberately no strength meter. Length is the requirement, and a colour score would push users toward symbol-heavy passwords that are harder to remember and no stronger in practice.

---

## Scope and Trade-offs

The brief's core is small, and that is what I built first: authentication, the student's consultation list, complete/incomplete toggling, booking, reschedule, cancel, and a read-only admin list. The domain stays in one `consultations` table.

Everything else is additive and sits behind the same APIs and RLS policies: the calendar/agenda view, `.ics` export, status counts, admin search/sort/pagination, and the theme toggle. None of them change the core behaviour, and they are the first things I would cut if the timebox were tighter. I kept them because consultations are inherently time-based and the extra queries are cheap. The brief did not require them.

The main trade-offs I accepted:

- **Layered code over a single-file demo.** Schemas, pure transitions, a service layer, Route Handlers, and a thin client keep each concern testable; the cost is a few more files than a minimal submission.
- **RLS plus server guards.** Slightly more code, but the data boundary still holds if a future endpoint forgets a check.
- **UTC storage, browser-local display.** Correct across time zones without storing a user time zone; recurring series would need one.

---

## Security & Scalability Overview

### Security Hardening

- **Verified server auth**: All API guards call `supabase.auth.getUser()`, which verifies the JWT with Supabase Auth. Unverified session data is never trusted.
- **No service-role key in app code**: Every query runs through the user's scoped `@supabase/ssr` client with RLS enforced.
- **Anti-enumeration**: Accessing or mutating another user's consultation returns a uniform `404 Not Found` (identical to a non-existent UUID).
- **CSRF protection on mutations**: `verifyMutatingOrigin` validates `Sec-Fetch-Site` and `Origin` against the request host on all `POST`/`PATCH` routes.
- **No sensitive response caching**: All authenticated API responses emit `Cache-Control: no-store, max-age=0`, and `proxy.ts` forwards Supabase session cache headers without redirecting `/api/**` routes to HTML login pages.
- **Safe search & `.ics` escaping**: Admin PostgREST `.or()` search splits full-name queries into up to 4 whitespace-separated tokens, strips filter delimiters (`(),`), and escapes SQL and PostgREST wildcards (`%`, `_`, `\`, `*`). The `.ics` generator escapes RFC 5545 delimiters and neutralises `\r`/`\n` to prevent iCalendar property injection.
- **HTTP security headers & redirect hygiene**: `next.config.ts` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy`. `/auth/confirm` validates `next` against protocol-relative (`//`) and backslash (`\`) open redirects.
- **Server-side sign-out**: the header posts to `/auth/signout`, so the server revokes the session and clears the auth cookies before the client navigates. This avoids a page load aborting the logout request.
- **Opt-in password reveal**: the sign-in, sign-up, and reset-password fields use a show/hide toggle. It only flips the input's `type` between `password` and `text` in the browser. No value is transmitted, logged, or stored differently, and the field is masked by default, so revealing a password stays the user's deliberate choice (mainly for shared or shoulder-surfing risk).
- **Password storage**: no password ever reaches the Next.js app. Sign-up, sign-in, and reset call Supabase Auth directly from the client, and Supabase stores only a bcrypt hash (`$2a$10$`) in `auth.users.encrypted_password`. Plaintext is never stored, logged, or returned by any endpoint. The demo seed hashes use the same cost, so local data matches production hashing.
- **Known limitation, session cookies are not `HttpOnly`**: `@supabase/ssr` sets the auth cookie so the browser client can refresh the session, which is its documented default and the behaviour of the Vercel template. The trade-off is that an XSS bug could read the token. Mitigations in place: React escaping on all rendered user content, no `dangerouslySetInnerHTML`, no third-party scripts, and `nosniff`/`DENY` headers. A stricter design (server-only auth routes with `HttpOnly` cookies plus a nonce-based CSP) is listed under Future Improvements.

### Scalability

- **Indexed Calendar month-range queries**: Switching months in Calendar view requests only the visible month grid (`GET /api/consultations?from=...&to=...`). The query stays on the composite `(student_id, scheduled_at)` index and does not load the student's entire history.
- **Zero-row status counts**: Dashboard status badges (`All`, `Scheduled`, `Completed`, `Cancelled`) are computed via parallel `HEAD` index-only count queries (`head: true, count: 'exact'`), avoiding row-payload transfers.
- **Server-side pagination & filtering**: Both Student List view and Admin view paginate, filter, sort, and search in PostgreSQL.
- **Trigram-backed admin search**: `pg_trgm` GIN indexes on `first_name`, `last_name`, and `reason` keep the admin `%search%` query index-backed as the table grows.
- **RLS admin check as an InitPlan**: the admin branch is wrapped in `(select public.is_admin())`, so Postgres evaluates it once per query.
- **Per-request auth cache**: `getAuthContext` is wrapped in React `cache()`, so the protected layout and page share one `getUser()` and role lookup per request.
- **Compact agenda layout**: Busy days or months in the Calendar side agenda group consultations into collapsible native `<details>` sections (keeping `Scheduled` expanded first and `Cancelled` collapsed) inside a scroll-bounded container.

### Scalability check

A rolled-back benchmark on the local stack with 100,000 synthetic consultations:

| Query | Result |
| --- | --- |
| Admin substring search (`%99999%`) | About 3 ms with the trigram indexes; about 145 ms with a forced sequential scan |
| Exact `count(*)` | About 11 ms |
| List page at offset 50,000 | About 8 ms |
| Admin RLS `count(*)` | About 12 ms, with `InitPlan` nodes for `auth.uid()` and `is_admin()` |

The insert of 100,000 rows, including maintenance of the three GIN indexes, took about 3.2 s. These are local, relative numbers from one machine. Treat the ratios as indicative. The search result is the important one: the planner uses a `BitmapOr` over the three trigram indexes. A sequential scan took about 145 ms.

The next bottlenecks at larger sizes are exact `count(*)` and offset pagination. Both grow with table size. Keyset pagination and an approximate count would be the next changes.

Run `npm run benchmark` to reproduce this. The script uses the local Supabase container and rolls back, so your data is unchanged.

---

## Verification & Testing

Run the full validation suite:

```bash
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint
npm test            # Vitest unit tests (30 tests across 8 files)
npm run build       # Production Next.js build
npm run benchmark   # 100k-row scalability check (requires the local Supabase stack)
```

The benchmark runs inside a transaction and rolls back, so it does not change your data.

A manual browser and API pass covered the full student flow (sign-up, book, complete, incomplete, reschedule, cancel), the admin read-only view, RBAC/RLS boundaries, and edge cases. It caught and fixed three real issues:
- Client-side sign-out was aborted by navigation and left stale Next.js router cache; sign-out now runs through `/auth/signout` before a full navigation to `/auth/login`.
- Requesting a page past the last row (including emptying Page 2 after cancelling its final item) caused PostgREST to return `PGRST103` (HTTP 416), surfacing as a 500 error; the service now returns a clean empty page and the UI steps back automatically.
- Admin search matched `first_name`, `last_name`, and `reason` against the full string, so searching a full name like `"Maya Lin"` returned zero rows and `"*"` acted as a wildcard; search now tokenises whitespace and escapes `*`.

Unit tests cover:
- Zod validation schemas (trimming, length bounds, future-date enforcement, pagination, and `from`/`to` range validation)
- Consultation state transition rules (`scheduled` / `completed` / `cancelled`)
- Service search tokenisation, wildcard escaping, and out-of-range pagination (`PGRST103`) handling
- Local ↔ UTC datetime formatters
- Calendar grid generation and month-range UTC bounds
- RFC 5545 `.ics` generation and CRLF injection escaping
- Mutating request `Origin` / `Sec-Fetch-Site` CSRF validation
- API route auth (`401`), role (`403`), and UUID (`400`) guards

---

## Future Improvements

If time permitted in a production rollout, the next logical extensions would be:

1. **Recurring consultation series**: Add a parent `consultation_series` table storing recurrence rules (`RRULE`) and the student's IANA time zone (so recurring times remain consistent across daylight saving transitions), with an optional `series_id` foreign key on `consultations` to support "edit this session" vs "edit following sessions".
2. **Tutor assignment & availability slots**: Introduce a `'tutor'` role, tutor availability windows, and a PostgreSQL exclusion constraint to prevent double-booking overlapping slots.
3. **Calendar subscription feeds & notifications**: Token-scoped read-only iCal subscription URLs (`webcal://`) plus email/webhook notifications on booking, reschedule, and cancellation.
4. **Rate limiting & end-to-end CI**: Edge/middleware rate limiting on auth and write APIs, plus automated Playwright E2E and `pgTAP` RLS test suites in GitHub Actions.
5. **Server-held session cookies**: move sign-in and refresh into Route Handlers so the auth cookie can be `HttpOnly`, and add a nonce-based Content Security Policy. This is the main hardening step beyond the `@supabase/ssr` default.
6. **Leaked-password screening**: enable Supabase's HaveIBeenPwned check so breached passwords are rejected at sign-up, which matters more than composition rules for real-world strength.

