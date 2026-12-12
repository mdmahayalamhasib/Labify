# Labify API

Labify is a research collaboration and shared-resource platform for labs of any kind. This repository is the NestJS REST API: researchers find partner labs, book shared equipment without double-booking, collaborate through proposals and agreements, run projects and meetings, and earn credits and badges for sharing. Administrators verify labs and researchers and moderate reported content.

Stack: NestJS 11, TypeScript, PostgreSQL with TypeORM (hand-written migrations, snake_case columns), JWT authentication, Nodemailer, Multer, and the Nest event emitter. The frontend is a separate Next.js application.

## Features

| Area | What it does |
| --- | --- |
| Accounts | Register, confirm the email link, sign in with JWT, forgot and reset password, roles (`researcher`, `lab_owner`, `admin`), suspended accounts are blocked immediately |
| Profiles | Name, skills, email preference, photo upload, ORCID verification against the public ORCID API (falls back to manual review) |
| Labs | Labs, members, capability tags, logo upload, public or private visibility, verification status |
| Partner search | Public search by text, domain, country, city, supervisor, equipment, tag, and verified status |
| Equipment and booking | Equipment with a per-hour credit cost, rules (max length, advance days, weekly quota, buffer, required training), approval flow, maintenance downtime blocks booking, overlapping bookings are rejected by the service and by a database exclusion constraint |
| Credits | Ledger of every charge, refund, and reward; balance is the sum of the entries |
| Collaboration | Collaboration Board posts (offer or request), proposals, accepting a proposal creates a collaboration with four agreement items (scope, timeline, data sharing, authorship), completion requires everyone to agree, reviews after completion |
| Projects | Projects, milestones with progress, tasks, and linked resources (URLs or PDF uploads) |
| Meetings | Meetings with attendees and responses, action items, minutes exported as PDF, calendar (`.ics`) export |
| Rewards | Credits for sharing equipment, reviewing proposals and partners, and completing collaborations, with daily caps; five badges |
| Notifications | In-app notifications for bookings, proposals, collaborations, meetings, badges, verification, and account status; email when the user allows it (meeting invites and account changes are always emailed) |
| Admin | Platform stats, verification queue for users and labs, report moderation (dismiss, remove content, suspend the author), account suspension |

## Requirements

- Node.js 20 or newer
- pnpm (`npm install -g pnpm`); the Dockerfile also uses pnpm
- PostgreSQL 13 or newer, with permission to create the `uuid-ossp` and `btree_gist` extensions (the default `postgres` user has it)
- Redis (used by the Bull queue connection)

## Local setup

1. Install dependencies and create your environment file:

   ```bash
   pnpm install --frozen-lockfile
   cp .env.example .env
   ```

   On Windows PowerShell, use `Copy-Item .env.example .env`. If pnpm aborts with `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`, run it with `CI=true`.

2. Edit `.env`. The settings that matter most locally:

   | Variable | Purpose |
   | --- | --- |
   | `PORT` | API port, default `5000` |
   | `DB_*` | PostgreSQL connection; the database named in `DB_DATABASE` must exist |
   | `JWT_BEARER_SECRET`, `COOKIE_SECRET` | Replace with long random values outside local development |
   | `FRONTEND_URL` | Used to build links in emails, e.g. the confirm-email and reset-password pages |
   | `CORS_ORIGINS` | Comma-separated browser origins allowed to call the API |
   | `MAILER_*` | SMTP settings. Leave `MAILER_HOST` empty to print emails to the console instead of sending them |
   | `EXPOSE_DEV_TOKENS` | `true` only for local testing: register and forgot-password responses include the token so you can confirm or reset without reading email |
   | `ORCID_API_URL` | Public ORCID API, default `https://pub.orcid.org/v3.0` |
   | `SEED_USER_PASSWORD`, `SEED_LAB_OWNER_PASSWORD` | Passwords for the demo users created by the seeder |

3. Create the database and apply the migrations:

   ```bash
   createdb labify_db
   pnpm run migration:run
   ```

   Accounts that existed before email confirmation was added are marked as confirmed, so they can still sign in. The booking-safeguards migration adds an exclusion constraint; it fails if the database already holds overlapping `PENDING` or `APPROVED` bookings on the same equipment, so cancel those first.

4. Optionally load demo data (a researcher, a lab owner, projects, milestones, and tasks):

   ```bash
   pnpm run seeder:run:dev
   ```

5. Start the API:

   ```bash
   pnpm run start:dev
   ```

The API runs at `http://localhost:5000`. Swagger is at [http://localhost:5000/api](http://localhost:5000/api) and the health check at [http://localhost:5000/health](http://localhost:5000/health). Uploaded files are served from `/uploads/...`.

### Making an admin

Registration never creates admins. Promote an existing account in SQL, then sign in again:

```sql
UPDATE users SET role = 'admin' WHERE email = 'you@example.com';
```

## Authentication and errors

- Every route requires `Authorization: Bearer <accessToken>` unless it is marked public. Public routes: register, login, confirm email, resend confirmation, forgot and reset password, lab search and detail, tags, capabilities, board posts, and the badge catalogue. A token sent to a public route is still used, so signed-in users also see their own private labs.
- Login returns `403` until the email is confirmed and for suspended accounts. A suspended user's existing token is rejected on the next request.
- `@Roles(...)` routes return `403` for other roles.
- Rate limits: 120 requests per minute overall; 10 per minute for login and register; 5 per minute for resend confirmation, forgot and reset password, and reports; 10 per minute for proposals.
- Validation errors return `400`, duplicates and conflicts `409`, wrong upload type `400`, and files over 2 MB `413`. Lists accept `page` and `limit` and return `{ data, meta: { page, limit, total, totalPages } }`.

## API reference

Swagger has every request and response schema. Main routes by module:

| Module | Routes |
| --- | --- |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/confirm-email`, `/auth/resend-confirmation`, `/auth/forgot-password`, `/auth/reset-password` |
| Profile | `GET /users/me`, `PATCH /users/me`, `POST /users/me/photo`, `POST /users/me/orcid/verify`, `POST /users/me/verification-request` |
| Users (admin) | `POST /users`, `GET /users`, `GET/PATCH/DELETE /users/:id` |
| Labs | `GET /labs?q=&domain=&country=&city=&supervisor=&equipment=&tagId=&verified=`, `POST /labs`, `GET/PATCH/DELETE /labs/:id`, `POST /labs/:id/logo`, `POST/DELETE /labs/:id/members`, `GET/POST/DELETE /labs/:id/capabilities`, `/labs/tags`, `POST /labs/:id/verification-request` |
| Equipment | `/equipment`, `/equipment-rules`, `/maintenance-tickets` |
| Bookings | `POST /bookings` (send `trainingConfirmed: true` when a rule requires training), `GET /bookings`, `GET/PATCH/DELETE /bookings/:id` |
| Credits | `GET /credits/me` |
| Board | `GET/POST /board-posts`, `GET/PATCH/DELETE /board-posts/:id`, `GET/POST /board-posts/:id/proposals` |
| Proposals | `GET /proposals/mine`, `GET /proposals/inbox`, `PATCH /proposals/:id` (accept or decline), `PATCH /proposals/:id/withdraw` |
| Collaborations | `GET /collaborations`, `GET /collaborations/:id`, `PATCH /collaborations/:id/items/:itemId`, `PATCH /collaborations/:id/status`, `GET/POST /collaborations/:id/reviews` |
| Projects | `/projects`, `/milestones`, `/tasks`, `GET/POST /projects/:projectId/resources`, `POST /projects/:projectId/resources/upload`, `DELETE /projects/:projectId/resources/:resourceId` |
| Meetings | `GET/POST /meetings`, `GET/PATCH/DELETE /meetings/:id`, `PATCH /meetings/:id/response`, `POST/PATCH/DELETE /meetings/:id/action-items`, `GET /meetings/:id/minutes.pdf`, `GET /meetings/:id/calendar.ics` |
| Notifications | `GET /notifications?unread=`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`, `PATCH /notifications/preferences` |
| Badges | `GET /badges`, `GET /badges/me`, `GET /badges/users/:userId` |
| Reports | `POST /reports` |
| Admin | `GET /admin/stats`, `GET /admin/reports`, `PATCH /admin/reports/:id`, `GET /admin/verifications`, `PATCH /admin/verifications/users/:id`, `PATCH /admin/verifications/labs/:id`, `PATCH /admin/users/:id/status` |

## How the pieces connect

- **Transactions.** Creating a booking locks the equipment row, re-checks overlap, downtime, and rules, then saves the booking and its credit charge together. Accepting a proposal updates it, creates the collaboration and its participants, and adds the four agreement items in one transaction.
- **Events.** Services emit events (`booking.created`, `booking.status_changed`, `proposal.created`, `proposal.decided`, `collaboration.completed`, `review.created`, `meeting.scheduled`, `badge.awarded`, `account.status_changed`, `verification.decided`; see `src/common/events/labify-events.ts`). Notifications and rewards listen to them, so a failed email or award never fails the original request.
- **Credits.** A booking costs `hours × equipment.creditCost`. Cancelled or rejected bookings are refunded. When a booking is completed, the lab owners earn what the booker paid. Each reward pays out once per source, and rewards are capped per day.
- **Uploads.** Photos and logos accept JPEG or PNG; project resources accept PDF; the limit is 2 MB. Files are stored under `uploads/<folder>/` with random names.

## Testing with Postman

Import `postman/Labify-API.postman_collection.json`. For a full local run, set `EXPOSE_DEV_TOKENS=true` and leave `MAILER_HOST` empty so registration returns the confirmation token and emails go to the console.

## Commands

```bash
pnpm run build                  # Compile to dist/
pnpm run start:prod             # Run the compiled API
pnpm run lint                   # ESLint with --fix
pnpm run migration:run          # Apply pending migrations
pnpm run migration:rollback     # Revert the latest migration
pnpm run migration:rollbackAll  # Revert every migration
pnpm run seeder:run:dev         # Load demo data
```

## Project layout

```text
src/
  common/       Guards, decorators, enums, events, mail, uploads, PDF writer, filters
  config/       Application and database configuration
  database/     Migrations (timestamped classes, run in order)
  modules/
    auth/           Register, login, email tokens, JWT strategy
    users/          Admin user management, profile, ORCID
    labs/           Labs, members, capability tags, search
    equipment/      Equipment
    equipment-rule/ Booking rules
    maintenance-ticket/
    booking/        Bookings and credit charges
    credit-ledger/  Credit balance and history
    project/, milestone/, task/   Projects and linked resources
    collaboration/  Board posts, proposals, collaborations, reviews
    meetings/       Meetings, attendees, action items, exports
    notifications/  Notifications and their event listener
    rewards/        Badges, reward rules, reward listener
    admin/          Reports, moderation, verification, stats
  providers/    PostgreSQL and Redis integrations
  seeder.ts     Demo data
  main.ts       HTTP server, security headers, CORS, Swagger, static uploads
postman/        Postman collection
docs/           Proposal, report, and architecture diagram
```

## Team

PhoenixDev, CSC4161 Advanced Programming in Web Technology: Sazid Ahmed Ekram, Kanij Fatema, Tasfia Islam Raisha, Mahay Alam Hasib.
