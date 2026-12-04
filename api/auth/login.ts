import bcrypt from 'bcryptjs'
import { sql } from '../_lib/db.js'
import { error, handle, json, readJson } from '../_lib/http.js'
import { normalizeEmail, sessionCookie } from '../_lib/auth.js'

// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer', 10)

export const POST = handle(async (req) => {
  const body = await readJson<{ email: string; password: string }>(req)
  const email = normalizeEmail(body?.email)
  const password = typeof body?.password === 'string' ? body.password : ''
  if (!email || !password) return error(400, 'Enter your email and password.')

  const rows = (await sql`
    SELECT id, email, name, password_hash FROM users WHERE email = ${email}
  `) as { id: number; email: string; name: string | null; password_hash: string }[]

  const row = rows[0]
  const ok = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH)
  if (!row || !ok) return error(401, 'Incorrect email or password.')

  const user = { id: row.id, email: row.email, name: row.name }
  return json({ user }, { headers: { 'set-cookie': await sessionCookie(req, user) } })
})
