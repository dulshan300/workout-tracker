import bcrypt from 'bcryptjs'
import { sql } from '../_lib/db.js'
import { error, handle, json, readJson } from '../_lib/http.js'
import { normalizeEmail, sessionCookie, type SessionUser } from '../_lib/auth.js'

export const POST = handle(async (req) => {
  const body = await readJson<{ email: string; password: string; name: string }>(req)
  const email = normalizeEmail(body?.email)
  const password = typeof body?.password === 'string' ? body.password : ''
  const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 60) || null : null

  if (!email) return error(400, 'Enter a valid email address.')
  if (password.length < 8) return error(400, 'Password must be at least 8 characters.')
  if (password.length > 128) return error(400, 'Password is too long.')

  const hash = await bcrypt.hash(password, 10)
  const rows = (await sql`
    INSERT INTO users (email, password_hash, name)
    VALUES (${email}, ${hash}, ${name})
    ON CONFLICT (email) DO NOTHING
    RETURNING id, email, name
  `) as SessionUser[]

  if (rows.length === 0) return error(409, 'An account with this email already exists.')

  const user = rows[0]
  return json({ user }, { status: 201, headers: { 'set-cookie': await sessionCookie(req, user) } })
})
