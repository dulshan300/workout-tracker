import { sql } from './_lib/db.js'
import { currentUser } from './_lib/auth.js'
import { error, handle, json, readJson } from './_lib/http.js'

interface SetInput {
  exercise: string
  setIndex: number
  weight: number | null
  reps: number | null
  seconds: number | null
}

interface SessionInput {
  clientId: string
  workout: string
  startedAt: string
  finishedAt: string
  sets: SetInput[]
}

const KEY = /^[a-z0-9-]{1,40}$/

function num(v: unknown, max: number, integer: boolean): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0 || n > max) return null
  return integer ? Math.round(n) : Math.round(n * 100) / 100
}

export const GET = handle(async (req) => {
  const user = await currentUser(req)
  if (!user) return error(401, 'Not signed in.')

  const sessions = await sql`
    SELECT s.id, s.workout_key AS workout, s.started_at AS "startedAt", s.finished_at AS "finishedAt",
      COALESCE(
        json_agg(json_build_object(
          'exercise', l.exercise_key, 'setIndex', l.set_index,
          'weight', l.weight::float, 'reps', l.reps, 'seconds', l.seconds
        ) ORDER BY l.exercise_order, l.set_index) FILTER (WHERE l.id IS NOT NULL),
        '[]'
      ) AS sets
    FROM workout_sessions s
    LEFT JOIN set_logs l ON l.session_id = s.id
    WHERE s.user_id = ${user.id}
    GROUP BY s.id
    ORDER BY s.started_at DESC
    LIMIT 300
  `
  return json({ sessions })
})

export const POST = handle(async (req) => {
  const user = await currentUser(req)
  if (!user) return error(401, 'Not signed in.')

  const body = await readJson<SessionInput>(req)
  if (!body || typeof body.clientId !== 'string' || body.clientId.length > 64) {
    return error(400, 'Invalid workout data.')
  }
  if (typeof body.workout !== 'string' || !KEY.test(body.workout)) return error(400, 'Invalid workout.')
  const startedAt = new Date(String(body.startedAt))
  const finishedAt = new Date(String(body.finishedAt))
  if (isNaN(startedAt.getTime()) || isNaN(finishedAt.getTime())) return error(400, 'Invalid dates.')
  if (!Array.isArray(body.sets) || body.sets.length > 200) return error(400, 'Invalid sets.')

  const sets = body.sets.filter(
    (s): s is SetInput => !!s && typeof s.exercise === 'string' && KEY.test(s.exercise),
  )

  // Exercise order follows first appearance, so history displays in the order the workout was done.
  const order = new Map<string, number>()
  for (const s of sets) if (!order.has(s.exercise)) order.set(s.exercise, order.size)

  const exercises = sets.map((s) => s.exercise)
  const orders = sets.map((s) => order.get(s.exercise)!)
  const indexes = sets.map((s) => num(s.setIndex, 50, true) ?? 0)
  const weights = sets.map((s) => num(s.weight, 2000, false))
  const reps = sets.map((s) => num(s.reps, 1000, true))
  const seconds = sets.map((s) => num(s.seconds, 36000, true))

  // One statement, so the session and its sets are saved atomically.
  // client_id makes retries from the offline queue idempotent.
  const rows = (await sql`
    WITH s AS (
      INSERT INTO workout_sessions (user_id, client_id, workout_key, started_at, finished_at)
      VALUES (${user.id}, ${body.clientId}, ${body.workout}, ${startedAt.toISOString()}, ${finishedAt.toISOString()})
      ON CONFLICT (user_id, client_id) DO NOTHING
      RETURNING id
    ), ins AS (
      INSERT INTO set_logs (session_id, exercise_key, exercise_order, set_index, weight, reps, seconds)
      SELECT s.id, x.exercise, x.ord, x.idx, x.weight, x.reps, x.seconds
      FROM s, unnest(
        ${exercises}::text[], ${orders}::int[], ${indexes}::int[],
        ${weights}::numeric[], ${reps}::int[], ${seconds}::int[]
      ) AS x(exercise, ord, idx, weight, reps, seconds)
    )
    SELECT id FROM s
  `) as { id: number }[]

  return json({ id: rows[0]?.id ?? null, duplicate: rows.length === 0 }, { status: 201 })
})

export const DELETE = handle(async (req) => {
  const user = await currentUser(req)
  if (!user) return error(401, 'Not signed in.')
  const id = Number(new URL(req.url).searchParams.get('id'))
  if (!Number.isInteger(id)) return error(400, 'Invalid id.')
  const rows = await sql`DELETE FROM workout_sessions WHERE id = ${id} AND user_id = ${user.id} RETURNING id`
  if (rows.length === 0) return error(404, 'Workout not found.')
  return json({ ok: true })
})
