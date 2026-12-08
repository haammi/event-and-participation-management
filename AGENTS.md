# AGENTS.md

Instructions for AI coding agents working in this repository.
Read this file fully before writing or changing any code.

## 1. Project

- **Context:** KOU Yazılım Kulübü, Mobil & Web Team, Proje 1: a secure web application.
- **Product:** Event and Participation Management (Proje 1 option #2): users create events, other users register, capacity is limited, and a waitlist exists.
- **Critical business rule:** the number of CONFIRMED registrations of an event never exceeds its capacity, even with simultaneous requests. A user cannot register twice for the same event. When a confirmed user cancels, the first person on the waitlist is promoted automatically.
- **Delivery:** runs locally only. There is NO deployment.
- **Team:** 2 students. They are beginners. They direct the AI and review its output, so the code must be easy to read and explain.

## 2. Working rules (how the agent behaves)

1. **Plan first.** Before a big change, write a short plan (3-7 lines) and wait for approval.
2. **Small steps.** One feature or fix per task. Do not rewrite unrelated files.
3. **Explain simply.** After each task, explain in plain language what you did, which files changed, and why. Assume the reader is a beginner.
4. **Ask before adding dependencies.** Name the package and why it is needed.
5. **Never invent.** If a requirement is unclear, ask. Do not guess security-related behavior.
6. **Verify.** Run `npm run typecheck` and `npm run lint` (and tests if they exist) before saying a task is done. Report the results honestly.
7. **Never delete data or files** (including migrations) without explicit approval.
8. **Comments:** add short comments only for non-obvious logic (auth, transactions, authorization checks).

## 3. Tech stack (do not change without approval)

| Layer | Choice |
|---|---|
| Language | TypeScript (`strict: true`) in both backend and frontend |
| Runtime | Node.js (current LTS) |
| Backend | Express |
| Database | PostgreSQL on Neon |
| ORM | Prisma (migrations are committed to git) |
| Password hashing | argon2 (or bcrypt) |
| Sessions | Own JWT, stored in an httpOnly cookie |
| Validation | Zod (on the backend, always) |
| Tests | Vitest + Supertest (ask before installing) |
| Security middleware | helmet, cors (restricted), express-rate-limit, cookie-parser |
| Frontend | React + Vite + TypeScript |
| Config | dotenv, `.env` is never committed |

**Forbidden:** Supabase Auth, Firebase Auth, Clerk, Auth0, NextAuth, or any ready-made auth service. Auth is written by hand in this repo.

## 4. Repository structure

```
/
├── AGENTS.md
├── README.md
├── .gitignore
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── src/
│   │   ├── index.ts            # server start
│   │   ├── app.ts              # express app, middleware
│   │   ├── config/env.ts       # validated environment variables
│   │   ├── middleware/         # auth, errorHandler, rateLimit, validate
│   │   ├── routes/             # auth.routes.ts, <feature>.routes.ts
│   │   ├── controllers/
│   │   ├── services/           # business logic (transactions live here)
│   │   ├── schemas/            # zod schemas
│   │   └── lib/prisma.ts       # single PrismaClient instance
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── src/
    │   ├── api/                # all fetch calls to the backend
    │   ├── pages/
    │   ├── components/
    │   └── main.tsx
    ├── .env.example
    └── package.json
```

Request flow: `route -> middleware (rate limit, auth, validate) -> controller -> service -> Prisma -> PostgreSQL`.
Keep this layering. Controllers stay thin; business rules go in services.

## 5. Commands

```
# backend (from /backend)
npm run dev          # start with auto-reload
npm run typecheck
npm run lint
npm run test
npx prisma migrate dev --name <short_name>   # create + apply a migration
npx prisma migrate dev --create-only --name <short_name>   # create only, to add manual SQL (e.g. CHECK) before applying
npx prisma generate

# frontend (from /frontend)
npm run dev
npm run typecheck
npm run lint
```

## 6. Security requirements (MANDATORY)

These map to the security table in the assignment. Every item must be satisfied, and the code will be checked against them.

| Topic | Rule |
|---|---|
| **Password storage** | Hash with argon2/bcrypt. Never store, log, or return plain passwords or hashes. |
| **Session** | JWT with an expiry (`expiresIn`, 15-60 min is fine for this project). Secret comes from env. Logout clears the cookie. |
| **Token storage** | Store the JWT in an `httpOnly` cookie with `SameSite=Lax` and `Secure` when in production. NEVER in `localStorage` or `sessionStorage`. Frontend uses `credentials: "include"`. |
| **Authorization** | The user id ALWAYS comes from the verified token (`req.user.id`), never from the request body, query, or URL. Every query for user-owned data filters by owner. If someone requests another user's resource, return `404` (do not reveal it exists). |
| **Input validation** | Validate `body`, `params`, and `query` with Zod on the backend for every endpoint. Frontend validation is only for convenience. Reject unknown or malformed input with `400`. |
| **SQL injection** | Use Prisma's query API only. No raw SQL built by string concatenation or template strings with user input. If raw SQL is truly needed, use `Prisma.sql` / tagged `$queryRaw` with parameters, and ask first. |
| **XSS** | React escapes output by default. NEVER use `dangerouslySetInnerHTML`. Do not insert user input into the DOM manually. |
| **CORS** | Allow only the exact frontend origin from env (e.g. `http://localhost:5173`), with `credentials: true`. Never `origin: "*"`. |
| **Brute force** | Rate-limit `/auth/login` and `/auth/register` (e.g. 5-10 attempts per 15 min per IP). Add a general limiter for the whole API. |
| **Secrets** | All secrets (`DATABASE_URL`, `JWT_SECRET`, ...) live in `.env`. Never hardcode or print them. Keep `.env.example` with fake placeholder values. Check `.gitignore` before every commit. |
| **Error messages** | Use one central error handler. Return generic messages to the client (no stack traces, SQL errors, file paths, or library names). Log details on the server only. Login failure message is always the same: "Invalid email or password". |
| **HTTP headers** | Use `helmet()`. Limit JSON body size (e.g. `express.json({ limit: "10kb" })`). |

## 7. Database and concurrency rules

- Schema changes ONLY through Prisma migrations. Do not use `prisma db push` on the shared Neon database. Do not edit existing migration files; create a new one.
- Use two connection strings if Neon requires it: `DATABASE_URL` (pooled, for the app) and `DIRECT_URL` (direct, for migrations).
- Neon free tier sleeps after about 5 minutes. The first request can be slow. This is normal, so do not "fix" it with hacks.
- **Critical business rule must hold under concurrent requests.** Do not use "read, check in JS, then write". Use one of:
  - `prisma.$transaction` with a conditional write (e.g. `updateMany` with a `where` that includes the rule, then check the `count`),
  - a database `UNIQUE` constraint or `CHECK` constraint,
  - row locking when needed (ask before using raw SQL for this).
- Every table with user data has a foreign key to the owner and an index on it.
- Always handle Prisma errors (e.g. unique violation `P2002`) and map them to correct HTTP status codes.

## 7A. Domain rules: events, registrations, waitlist

### Data model (version 1, keep it small)

```
User ──< Event            (Event.organizerId -> User.id, the creator owns the event)
User ──< Registration >── Event
```

- `User`: id, email (unique), name, passwordHash, createdAt. There is NO `role` field in version 1.
- `Event`: id, title, description, location, startsAt, capacity (Int, must be > 0), organizerId, createdAt.
- `Registration`: id, eventId, userId, status (`CONFIRMED` | `WAITLISTED`), createdAt.
  - `@@unique([eventId, userId])`: one registration per user per event, enforced by the database.
  - `onDelete: Cascade` from Event, so deleting an event removes its registrations.
  - Waitlist order = `createdAt` ascending, then `id` ascending (first come, first served).
- Add a database `CHECK (capacity > 0)` for events. Prisma cannot express it, so use `migrate dev --create-only` and add the SQL by hand, then apply.
- Clubs and admin roles are NOT part of version 1. Add them later only if the team decides to.

### Mass assignment (never trust the client for these fields)

- The request body may NEVER set: `id`, `organizerId`, `userId`, `status`, `createdAt`, or any role.
- Zod schemas for request bodies use `.strict()` so unexpected fields are rejected with `400`.
- `organizerId` and `userId` always come from `req.user.id`. `status` is decided by the server.
- If roles are added later: every new user gets the lowest role by default, and higher roles are assigned only by a seed script or by an authorized admin, never through public registration.

### Register for an event: `POST /api/events/:id/register`

Run everything in ONE `prisma.$transaction`:
1. Lock the event row first (`SELECT ... FOR UPDATE` through tagged `$queryRaw` with parameters; ask for approval before writing this raw query). This makes registrations for the same event run one after another.
2. Check that the event exists and has not started yet (`startsAt` in the future), otherwise `404` / `409`.
3. Count CONFIRMED registrations of this event, inside the same transaction.
4. If count < capacity, create the registration as `CONFIRMED`; otherwise as `WAITLISTED`.
5. If the unique constraint fails (`P2002`), return `409` "Already registered". The transaction rolls back.

Return `201` with the registration and its status.

### Cancel registration: `DELETE /api/events/:id/register`

Run in ONE `prisma.$transaction`:
1. Lock the event row (same as above).
2. Find the registration of `req.user.id` for this event. If none, `404`.
3. Delete it.
4. If the deleted one was `CONFIRMED`: find the oldest `WAITLISTED` registration; if one exists, change it to `CONFIRMED`.
5. Return `204`.

A user can only cancel their own registration. The organizer cannot cancel other people's registration through this endpoint.

### Event ownership

- Only the organizer can `DELETE` the event and read `GET /api/events/:id/participants`.
- Everyone logged in can list events and read one event.
- Updating an event (`PATCH`) is NOT in version 1. If it is added later: reject lowering `capacity` below the current CONFIRMED count (`409`), and raising capacity must promote waitlisted users inside a transaction.

### Required tests (concurrency)

Tests run against a SEPARATE test database (a Neon branch or a second database), never against the shared development data.

1. **Capacity:** capacity = 5, 30 different users register at the same time (`Promise.all`). Expect exactly 5 `CONFIRMED`, 25 `WAITLISTED`, and no error `500`.
2. **Duplicate:** one user sends 10 register requests at the same time. Expect exactly 1 registration row and the other requests get `409`.
3. **Promotion:** cancel one `CONFIRMED` registration. Expect exactly one waitlisted user promoted, and it is the oldest one. Then cancel two confirmed ones at the same time: expect exactly two promotions, no person promoted twice, and CONFIRMED count still equals capacity.
4. **Authorization:** user B cannot cancel user A's registration, cannot delete A's event, and cannot read A's participants list.

## 8. API conventions

- JSON only. Prefix: `/api`.
- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.
- Events:
  - `GET /api/events` (list), `GET /api/events/:id` (one)
  - `POST /api/events` (create, organizer = current user)
  - `DELETE /api/events/:id` (organizer only)
  - `GET /api/events/:id/participants` (organizer only)
- Registration:
  - `POST /api/events/:id/register`
  - `DELETE /api/events/:id/register`
  - `GET /api/registrations/me` (my registrations and their status)
- `PATCH /api/events/:id` is optional and comes after everything else works (see section 7A).
- Status codes: `200`, `201`, `204`, `400` (validation), `401` (not logged in), `403` (not allowed by role), `404` (not found or not yours), `409` (conflict, e.g. capacity full), `429` (rate limit), `500` (generic).
- Response shape for errors: `{ "error": { "message": "...", "code": "..." } }`.

## 9. Code style

- TypeScript strict. No `any` (use `unknown` and narrow).
- Naming: `camelCase` for variables and functions, `PascalCase` for types and components, `kebab-case` or `camelCase.ts` for files (stay consistent).
- Use `async/await`. Always handle rejected promises (wrap async handlers or use an async error wrapper).
- No dead code, no commented-out code, no `console.log` of sensitive data.
- Keep functions short and named by what they do.

## 10. Git workflow

- `main` is always working. Work on branches: `feature/<name>`, `fix/<name>`.
- Every schema change comes in its own PR with its migration file.
- Small, meaningful commits using Conventional Commits:
  `feat: add register endpoint`, `fix: check owner on delete`, `chore: add .env.example`.
- Never commit: `.env`, `node_modules`, build output, real secrets.
- Before committing, run typecheck and lint, and show the diff summary.

## 11. Definition of done (check before delivery)

- [ ] Register, login, logout work; passwords are hashed; JWT is in an httpOnly cookie with expiry
- [ ] Add, list, delete work from the frontend against the real API
- [ ] A user cannot read, change, or delete another user's data (tested with another user's id)
- [ ] The critical business rule holds with simultaneous requests (tested)
- [ ] Capacity is never exceeded; duplicate registration is impossible (DB unique constraint + transaction)
- [ ] Waitlist promotion works and follows first come, first served
- [ ] The client cannot set `status`, `organizerId`, `userId`, or any role (strict Zod schemas)
- [ ] The 4 concurrency and authorization tests from section 7A pass
- [ ] All inputs are validated on the backend with Zod
- [ ] No raw SQL with user input; no `dangerouslySetInnerHTML`
- [ ] CORS is restricted; rate limit on login works
- [ ] No secrets in code or git history; `.env.example` exists
- [ ] Errors do not leak internal details
- [ ] README explains how to run the project locally
- [ ] Meaningful commit history on GitHub
- [ ] The team can explain: architecture, why this stack, the critical algorithm, and how each security topic was solved
