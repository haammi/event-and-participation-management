# Event and Participation Management

A full-stack secure web application built for **KOU Yazılım Kulübü (Mobil & Web Team, Proje 1)**.
Logged-in users can create events with a limited capacity, browse events, register for seats, join an automatic first-come-first-served waitlist when an event is full, cancel their registrations, and (as an event organizer) view separate confirmed/waitlisted participant lists or delete their events.

---

## 1. Tech Stack

| Layer | Technology | Why we chose it |
|---|---|---|
| Language | **TypeScript** (`strict: true`) | Catches type mismatches between API contracts, Prisma models, and React components before runtime. |
| Backend | **Node.js + Express 5** | Minimal, transparent HTTP layer that makes middleware ordering (security headers, CORS, rate limiting, auth, validation) easy to follow and explain. |
| Database | **PostgreSQL on Neon** | Relational database with ACID transactions, row-level locking (`FOR UPDATE`), `UNIQUE` constraints, and `CHECK` constraints needed to enforce capacity safely. |
| ORM | **Prisma 7** (`@prisma/adapter-pg` + `pg`) | Type-safe queries and versioned SQL migrations committed to git, using PostgreSQL's standard TCP pooler for runtime queries. |
| Auth | **Hand-written JWT + `argon2`** | Implements authentication from scratch (no third-party auth service) with memory-hard `argon2` password hashing and signed `HS256` JWTs stored in an `httpOnly` cookie. |
| Validation | **Zod 4** | Validates every `params`, `query`, and `body` on the backend with `z.strictObject(...)`, rejecting malformed or unexpected fields with `400`. |
| Frontend | **React 19 + Vite + React Router** | Fast local development server, automatic JSX escaping against XSS, and straightforward client-side routing without heavy UI or state libraries. |

---

## 2. Running Locally

### Prerequisites
- **Node.js** (current LTS) and `npm`
- **Git**
- A **PostgreSQL database on Neon** (free tier works fine)

### Step 1: Clone the repository
```bash
git clone https://github.com/haammi/event-and-participation-management.git
cd event-and-participation-management
```

### Step 2: Configure environment variables
Copy the example files and fill in your own local values (never commit `.env` files):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

In Neon, open the **Connect** dialog for your database to copy both the **pooled** connection string (`DATABASE_URL`) and the **direct** (unpooled) connection string (`DIRECT_URL`).

#### `backend/.env`
| Variable | Required | Explanation |
|---|---|---|
| `NODE_ENV` | No (default `development`) | Runtime mode: `development`, `test`, or `production`. Enables `Secure` cookies in `production`. |
| `PORT` | No (default `3000`) | Local port for the Express API server. |
| `CLIENT_ORIGIN` | Yes | Exact frontend URL allowed by CORS (e.g. `http://localhost:5173`). |
| `DATABASE_URL` | Yes | **Pooled** PostgreSQL connection string from the Neon **Connect** dialog (used by the app at runtime). |
| `DIRECT_URL` | Yes | **Direct** (unpooled) PostgreSQL connection string from the Neon **Connect** dialog (used by Prisma CLI for migrations). |
| `JWT_SECRET` | Yes | Random secret (at least 32 characters) used to sign JWTs. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. |
| `JWT_EXPIRES_IN_MINUTES` | No (default `30`) | Session token lifetime in minutes (allowed range: `15`–`60`). |

#### `frontend/.env`
| Variable | Required | Explanation |
|---|---|---|
| `VITE_API_URL` | Yes | Base URL of the backend API (e.g. `http://localhost:3000/api`). |

### Step 3: Install dependencies and apply migrations
```bash
# Backend
cd backend
npm ci
npx prisma generate
npx prisma migrate deploy

# Frontend
cd ../frontend
npm ci
```

> **Schema changes note (for developers):** Use `npx prisma migrate dev --name <short_name>` (or `--create-only` when adding manual SQL such as `CHECK` constraints) only when modifying `backend/prisma/schema.prisma`. **Never accept a database reset prompt** when running against the shared Neon database.

### Step 4: Start backend and frontend
Run each in its own terminal:

```bash
# Terminal 1: backend (http://localhost:3000)
cd backend
npm run dev

# Terminal 2: frontend (http://localhost:5173)
cd frontend
npm run dev
```

Open `http://localhost:5173`, register an account, log in, and create an event.

> **Neon free tier note:** Neon automatically suspends idle databases after about 5 minutes of inactivity. The first request after an idle period may take a few seconds while the database wakes up — this is normal.

---

## 3. Architecture

### Backend request flow
Every API request passes through clear, single-responsibility layers:

```text
route -> middleware (rate limit, auth, validate) -> controller -> service -> Prisma -> PostgreSQL
```

- **Routes** (`backend/src/routes/`) define URLs and attach `requireAuth`, rate limiters, and `validate(...)`.
- **Controllers** (`backend/src/controllers/`) stay thin: they read validated input and `getUserId(req)`, call a service, and return JSON or `204`.
- **Services** (`backend/src/services/`) own business rules, ownership checks, explicit Prisma `select` projections, and database transactions.
- **Central error handler** (`backend/src/middleware/errorHandler.ts`) catches `AppError` and unexpected errors and sends `{ "error": { "message": "...", "code": "..." } }` without leaking internal details.

### Frontend ↔ API communication
- All requests go through one shared wrapper in `frontend/src/api/client.ts` with `credentials: "include"` so the browser automatically attaches the `httpOnly` session cookie.
- Vite is pinned to `port: 5173` with `strictPort: true` (`frontend/vite.config.ts`) to match the backend's strict CORS origin (`http://localhost:5173`, `credentials: true`).
- On app start, `AuthProvider` (`frontend/src/context/AuthProvider.tsx`) calls `GET /api/auth/me` to check session state and stores only the returned user profile in React memory — never in `localStorage` or `sessionStorage`.

### Folder structure
```text
/
├── AGENTS.md
├── README.md
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma               # User, Event, Registration models & indexes
│   │   └── migrations/                 # Committed SQL migrations (incl. CHECK capacity > 0)
│   ├── prisma.config.ts                # Prisma CLI config using DIRECT_URL
│   └── src/
│       ├── index.ts                    # Server startup
│       ├── app.ts                      # Express app, helmet, CORS, rate limit, routers
│       ├── config/env.ts               # Zod-validated environment variables
│       ├── lib/                        # prisma.ts, jwt.ts, authCookie.ts
│       ├── middleware/                 # auth.ts, validate.ts, rateLimit.ts, errorHandler.ts
│       ├── schemas/                    # Strict Zod schemas (auth, events, common)
│       ├── routes/                     # auth, events, registrations routes
│       ├── controllers/                # Thin HTTP handlers
│       └── services/                   # Business logic & transactions
└── frontend/
    ├── vite.config.ts                  # Dev server on port 5173 (strictPort: true)
    └── src/
        ├── config/env.ts               # Validates VITE_API_URL
        ├── api/                        # client.ts, auth.ts, events.ts, registrations.ts, types.ts
        ├── context/                    # authContext.ts, AuthProvider.tsx
        ├── components/                 # Navbar.tsx, ProtectedRoute.tsx
        ├── lib/                        # errors.ts, format.ts
        └── pages/                      # Home, Login, Register, Events, EventDetail,
                                        # MyEvents, CreateEvent, EventParticipants,
                                        # MyRegistrations, NotFound
```

---

## 4. Critical Algorithm: Capacity and Waitlist

The core business rule is that **`CONFIRMED` registrations must never exceed an event's `capacity`, a user cannot register twice for the same event, and cancelling a confirmed spot must promote the oldest waitlisted user** — even when many requests arrive at the exact same millisecond.

A naive "read count in JS, then insert" approach fails under concurrency because two requests can read `4/5` at the same time and both insert as `CONFIRMED`, resulting in `6/5`.

### How we solve it (`backend/src/services/registrations.service.ts`)
1. **Row-level locking inside a single transaction (`lockEvent`)**:
   Both `registerForEvent` and `cancelRegistration` wrap all work in `prisma.$transaction(...)` and immediately execute:
   ```sql
   SELECT "capacity", "startsAt" FROM "Event" WHERE "id" = $1 FOR UPDATE
   ```
   via Prisma's parameterized tagged `$queryRaw`. PostgreSQL locks that event row until the transaction commits or rolls back, forcing concurrent registration and cancellation requests for the same event to execute strictly one after another.
2. **Registration (`registerForEvent`)**:
   - Locks the event row (`404` if missing) and verifies `startsAt > now` (`409 EVENT_STARTED` otherwise).
   - Counts `CONFIRMED` registrations for the event inside the same locked transaction.
   - Assigns `CONFIRMED` if `confirmedCount < capacity`, otherwise `WAITLISTED` (the client never sends a status).
   - Inserts the row. If the user is already registered, PostgreSQL enforces `@@unique([eventId, userId])` (`backend/prisma/schema.prisma`), Prisma throws `P2002`, the transaction rolls back, and the API returns `409 ALREADY_REGISTERED`.
3. **Cancellation and promotion (`cancelRegistration`)**:
   - Locks the same event row so concurrent cancellations cannot promote the same waitlisted user twice.
   - Looks up only the logged-in user's registration (`eventId_userId` using `req.user.id`), returning `404` if none exists, and deletes it.
   - If the deleted registration was `CONFIRMED`, finds the oldest `WAITLISTED` registration (`orderBy: [{ createdAt: "asc" }, { id: "asc" }]`, supported by `@@index([eventId, status, createdAt])`) and updates it to `CONFIRMED` inside the same transaction.
4. **Database-level invariants**:
   - `@@unique([eventId, userId])` (`backend/prisma/schema.prisma`) makes duplicate registrations impossible.
   - `CHECK ("capacity" > 0)` (`backend/prisma/migrations/20261208073611_init/migration.sql`) prevents zero or negative capacities.
   - `onDelete: Cascade` removes registrations cleanly when an event is deleted.
   - If extreme load exceeds the transaction wait timeout (`P2028`), `toBusyErrorIfTimedOut` returns `503 SERVER_BUSY` cleanly with nothing saved.
   - `getWaitlistPosition` computes a waitlisted user's 1-based queue position for display using the same `(createdAt, id)` ordering.

---

## 5. Security Overview

| Security Topic | How it is solved | Where it lives |
|---|---|---|
| **Password storage** | Passwords are hashed with `argon2` (salted `argon2id`). Plain passwords and hashes are never logged or returned. A dummy hash check equalizes login timing when an email does not exist. | `backend/src/services/auth.service.ts` |
| **Session** | Hand-written `HS256` JWTs signed with `JWT_SECRET` carrying only `sub: userId` and an explicit expiry (`JWT_EXPIRES_IN_MINUTES`, default 30 min, allowed 15–60 min). Rejects other algorithms (such as `none`). Logout clears the cookie. | `backend/src/lib/jwt.ts`, `backend/src/controllers/auth.controller.ts` |
| **Token storage** | Stored only in an `httpOnly`, `SameSite=Lax` cookie (`access_token`, `Secure` in production) with a 30-minute default lifetime (`JWT_EXPIRES_IN_MINUTES`, 15–60 min). Never stored in `localStorage` or `sessionStorage`; frontend sends `credentials: "include"`. | `backend/src/lib/authCookie.ts`, `frontend/src/api/client.ts` |
| **Authorization** | User ID always comes from the verified JWT cookie (`requireAuth` / `getUserId`), never from body, query, or URL. Queries for private or organizer-only resources filter by owner (`organizerId` or `userId`) and return `404` on mismatch so resource existence is not revealed. | `backend/src/middleware/auth.ts`, `backend/src/services/events.service.ts`, `backend/src/services/registrations.service.ts` |
| **Input validation** | Every endpoint validates `params`, `query`, and `body` with Zod `z.strictObject(...)` schemas, rejecting unknown fields (mass assignment like `organizerId`, `userId`, `status`, `role`) with `400`. | `backend/src/middleware/validate.ts`, `backend/src/schemas/*.schema.ts` |
| **SQL injection** | Everything goes through Prisma's query API except two tagged `$queryRaw` calls: the `SELECT ... FOR UPDATE` row lock in `lockEvent` (with `eventId` as a bound parameter) and a `SELECT 1` database connectivity script. No raw SQL is ever built by string concatenation. | `backend/src/services/*.service.ts`, `backend/src/scripts/checkDb.ts` |
| **XSS** | React escapes all rendered user content (`title`, `description`, `location`, `name`) by default. `dangerouslySetInnerHTML` and `innerHTML` are never used anywhere. | `frontend/src/pages/*.tsx` |
| **CORS** | Restricted to the exact `CLIENT_ORIGIN` environment variable (`http://localhost:5173`) with `credentials: true`; never `origin: "*"`. | `backend/src/app.ts`, `frontend/vite.config.ts` |
| **Brute force** | Rate limiting with `express-rate-limit`: 10 failed login attempts / 15 min (`loginRateLimiter`), 10 register attempts / 15 min (`authRateLimiter`), and 100 requests / 15 min across the API (`generalRateLimiter`). | `backend/src/middleware/rateLimit.ts`, `backend/src/routes/auth.routes.ts`, `backend/src/app.ts` |
| **Secrets** | All secrets (`DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`) live in `.env` (gitignored), validated at startup without printing values; `.env.example` contains placeholders only. | `backend/src/config/env.ts`, `.gitignore`, `backend/.env.example`, `frontend/.env.example` |
| **Error messages** | One central error handler logs full details on the server and sends generic `{ error: { message, code } }` responses to clients (no stack traces, SQL, or paths). Login always returns `"Invalid email or password"`. | `backend/src/middleware/errorHandler.ts`, `backend/src/services/auth.service.ts` |
| **HTTP security headers** | `helmet()` sets protective HTTP headers on every response, and `express.json({ limit: "10kb" })` caps JSON payload sizes. | `backend/src/app.ts` |

---

## 6. API Summary

All API routes are prefixed with `/api` and return JSON (except `204 No Content` responses).

| Method | Path | Auth / Ownership | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Health check (`{ "status": "ok" }`). |
| `POST` | `/api/auth/register` | Public (rate-limited) | Create a new user account (`201`, does not log in). |
| `POST` | `/api/auth/login` | Public (rate-limited) | Verify credentials and set the `httpOnly` JWT cookie (`200`). |
| `POST` | `/api/auth/logout` | Public | Clear the auth cookie (`204`). |
| `GET` | `/api/auth/me` | Logged-in user | Return the currently logged-in user (`200` or `401`). |
| `GET` | `/api/events` | Logged-in user | List all events (newest `startsAt` first) with `confirmedCount` and `waitlistedCount`. |
| `GET` | `/api/events/:id` | Logged-in user | Get one event with occupancy and waitlist counts (`404` if not found). |
| `POST` | `/api/events` | Logged-in user | Create an event (`organizerId` taken from the JWT cookie, `201`). |
| `DELETE` | `/api/events/:id` | Organizer only | Delete an event and cascade-delete its registrations (`204`; `404` if not found or not yours). |
| `GET` | `/api/events/:id/participants` | Organizer only | Return separate `confirmed` and `waitlisted` (with queue `position`) participant lists (`404` if not found or not yours). |
| `POST` | `/api/events/:id/register` | Logged-in user | Register for an event; server assigns `CONFIRMED` or `WAITLISTED` (`201`). |
| `DELETE` | `/api/events/:id/register` | Logged-in user (own) | Cancel your own registration and auto-promote the next waitlisted user if confirmed (`204`). |
| `GET` | `/api/registrations/me` | Logged-in user | List your own registrations sorted by event date, including `waitlistPosition` when waitlisted. |

---

## 7. Tests and Verification

### Typecheck and lint
Run in both `backend/` and `frontend/`:
```bash
npm run typecheck
npm run lint
```

### Automated tests
Backend integration tests use **Vitest + Supertest** (`backend/vitest.config.mts`) and run sequentially (`fileParallelism: false`) against a real PostgreSQL database. Because `backend/tests/setup.ts` deletes all rows from `Registration`, `Event`, and `User` before every test, tests **must** use a separate test database (for example, a dedicated Neon branch). As a safety guard, `vitest.config.mts` compares the database host/name in `backend/.env.test` against `backend/.env` and refuses to start if they point to the same database.

#### One-time test database setup
1. Create `backend/.env.test` (never commit it — `.env.*` is ignored by `.gitignore`) with the pooled and direct URLs of your separate test database (see the comments at the bottom of `backend/.env.example`):
   ```env
   DATABASE_URL="<pooled URL of the test database>"
   DIRECT_URL="<direct URL of the test database>"
   ```
   All other settings (such as `JWT_SECRET`) are loaded from `backend/.env`.
2. Apply the Prisma migrations once to the test database from `backend/`:
   ```bash
   npm run test:db:migrate
   ```

#### Running tests and checks
From `backend/`:
```bash
npm run test
npm run typecheck
npm run lint
```

#### What the test suite covers
- `backend/tests/smoke.test.ts`: App serves requests without starting a server (`GET /api/health`), tables are emptied before every test, `createTestUser` produces a valid auth cookie, and the full `register` → `login` → `/me` → `logout` flow works end-to-end.
- `backend/tests/authorization.test.ts`: Cross-user ownership isolation (cannot delete another user's event, read another user's participant list even if registered, or cancel another user's registration), `401` on all protected endpoints without a cookie or with invalid/tampered tokens, mass assignment rejection (`400` on extra `organizerId`, `id`, `status`, or `userId` fields), and verification that `404` responses do not leak emails, hashes, or event details.
- `backend/tests/registrations.concurrency.test.ts` (issue #19): Concurrency and edge-case tests — 30 simultaneous users competing for capacity 5 (`5 CONFIRMED`, `25 WAITLISTED`), 10 simultaneous duplicate requests from one user (`1 × 201`, `9 × 409`), single and simultaneous cancellations promoting the oldest waitlisted users (with `id` tie-breaking and no promotion when a waitlisted user cancels), mixed simultaneous registrations and cancellations, and edge cases (`404` unknown event, `409` started event, re-registering at the end of the waitlist, and `waitlistPosition` in `GET /api/registrations/me`).

---

## 8. Known Limitations

- **Local execution only:** The application is designed and configured to run locally (no cloud deployment, per course requirements).
- **No refresh tokens:** Sessions use a single short-lived `httpOnly` JWT (default 30 minutes, configurable between 15 and 60 minutes). After expiry, the user simply logs in again.
- **In-memory rate limiting:** `express-rate-limit` stores counters in Node.js process memory, so counters reset when the server restarts and are not shared across multiple server instances.
- **Transitive Prisma CLI audit warning:** Running `npm audit` in `backend/` currently reports 3 high-severity findings from a single transitive `devDependency` chain: `prisma` → `@prisma/config` → `effect <=3.22.0` (ReDoS in `Schema.TemplateLiteral`, `GHSA-7589-6fvf-x4pw`). It affects only the local Prisma CLI tool (not runtime API request handling), and `npm audit fix --force` would perform a breaking downgrade to `prisma@6.12.0`.
