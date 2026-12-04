// Creates or updates the database schema. Safe to run repeatedly.
// Usage: npm run db:migrate   (reads DATABASE_URL from .env)
import { neon } from '@neondatabase/serverless'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL is not set')
  process.exit(1)
}
const sql = neon(url)

const statements = [
  `CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    name          TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS workout_sessions (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id   TEXT NOT NULL,
    workout_key TEXT NOT NULL,
    started_at  TIMESTAMPTZ NOT NULL,
    finished_at TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, client_id)
  )`,
  `CREATE INDEX IF NOT EXISTS workout_sessions_user_started
    ON workout_sessions (user_id, started_at DESC)`,
  `CREATE TABLE IF NOT EXISTS set_logs (
    id             SERIAL PRIMARY KEY,
    session_id     INTEGER NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
    exercise_key   TEXT NOT NULL,
    exercise_order INTEGER NOT NULL DEFAULT 0,
    set_index      INTEGER NOT NULL,
    weight         NUMERIC(7,2),
    reps           INTEGER,
    seconds        INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS set_logs_session ON set_logs (session_id)`,
]

for (const s of statements) await sql.query(s)
console.log('Database schema is up to date.')
