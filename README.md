# Workout Tracker

A mobile-first, installable web app (PWA) for following an A/B/C gym plan: animated exercise demos, set-by-set logging, rest timer, history and progress charts. Logging works offline and syncs when the connection returns.

## Local development

```bash
npm install
npm run db:migrate   # creates tables in the database from .env
npm run dev          # app + API on http://localhost:5173
```

`.env` needs:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon Postgres connection string |
| `JWT_SECRET` | Random string (32+ chars) that signs login cookies |

## Deploying to Vercel

1. In the Vercel project → Settings → Environment Variables, make sure `DATABASE_URL` exists (the Neon integration adds it) and add `JWT_SECRET`, a different random value from the local one.
2. Push to the connected branch. Vercel builds with `npm run build`, serves `dist/`, and deploys `api/` as functions.
3. Run `npm run db:migrate` once against the production database, if it's a different one from your local `.env`.

## Install on a phone

Open the deployed URL. On iOS, use Safari → Share → **Add to Home Screen**. On Android, use Chrome → **Install app**. The Account tab shows an Install button when the browser supports it.
