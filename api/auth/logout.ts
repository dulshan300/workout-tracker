import { clearCookie } from '../_lib/auth.js'
import { json } from '../_lib/http.js'

export function POST(req: Request) {
  return json({ ok: true }, { headers: { 'set-cookie': clearCookie(req) } })
}
