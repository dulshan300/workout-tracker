# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A mobile-first PWA for following a fixed A/B/C gym plan and logging every set. Vue 3 + TypeScript SPA (Vite) with Vercel serverless functions in `api/` and a Neon Postgres database. Email/password auth is hand-rolled (bcrypt + JWT in an httpOnly cookie); Neon's own `neon_auth` schema in the same database is **not** used.

## Commands

- `npm run dev`: Vite dev server. It also serves `api/**/*.ts` through `vite-dev-api.ts`, so no `vercel dev` is needed
- `npm run build`: `vue-tsc -b`, then `vite build` (also generates the service worker into `dist/`)
- `npm run typecheck`: type-check only. There is no linter or test runner
- `npm run db:migrate`: create or update the schema (`scripts/migrate.mjs`, idempotent; reads `.env`)

Env (in `.env` locally, Vercel project settings in production): `DATABASE_URL`, `JWT_SECRET` (32+ chars). `.env` holds real credentials and is git-ignored.

## Architecture

**API (`api/`)**: each file is a Vercel function exporting Web-standard handlers (`export const GET = handle(async (req: Request) => Response)`). Files and folders starting with `_` are helpers, not routes. Relative imports in `api/` must use `.js` extensions (`'../_lib/db.js'`), because Vercel runs them as ESM. `vite-dev-api.ts` mirrors Vercel's file-to-route mapping in dev, so a new endpoint is just a new file.
- `api/_lib/auth.ts`: JWT cookie `wt_session` (30 days). `currentUser(req)` is the auth check every endpoint calls.
- `api/sessions.ts`: GET (all of the user's sessions with sets as JSON), POST (one CTE statement inserts the session and its sets atomically; `UNIQUE(user_id, client_id)` makes offline retries idempotent), DELETE `?id=`.

**Client state (`src/stores/`)**: plain `reactive()` modules, no Pinia, each persisted to `localStorage` under `wt:*` keys.
- `active.ts`: the in-progress workout (sets, rest timer, plank hold timer). It survives reloads and closing the app.
- `history.ts`: cached sessions plus a `pending` queue. Finished workouts go into the queue first, then `syncPending()` POSTs them (also on the `online` event). `allSessions` merges both. Progress, "last time" hints and the A→B→C rotation are all derived client-side from it.
- `auth.ts`: the user is cached so the app opens offline; `checkSession()` verifies it in the background.

**Plan data (`src/data/plan.ts`)**: the workouts and exercises are static code, not DB rows. The DB stores only `workout_key` and `exercise_key` strings, so renaming a key orphans its history.

**Exercise animations (`src/anim/`)**: procedural SVG stick figures, not image files. `rig.ts` is a 2D rig: forward kinematics from joint angles, or two-bone IK from `hand`/`foot` targets; `ankle` plants the foot. Coordinates are a 200×150 viewBox, y points down, angles are in degrees with 0 = right and 90 = down. `exercises.ts` defines each exercise as a start and end `Pose` plus equipment shapes; `ExerciseAnimation.vue` blends the two over time. When you add an exercise, add an entry in both `plan.ts` and `ANIMS`, using the same key.

## Conventions

- `erasableSyntaxOnly` is on: no `enum`, `namespace` or constructor parameter properties. `noUnusedLocals` and `noUnusedParameters` fail the build.
- Don't use `key` as a prop or route-param name (it's reserved in Vue). Routes use `:workoutKey` and `:exerciseKey`.
- Styling: global tokens and shared classes (`.btn`, `.card`, `.input`, `.page`) live in `src/style.css`. Components use scoped CSS. Watch for class names that collide inside one component (a `.done` summary class once broke `.set.done` rows).
- Dark theme only. Accent `--accent` (#c5f135). Weights are kg only.
