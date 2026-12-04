import { SignJWT, jwtVerify } from 'jose'

const COOKIE = 'wt_session'
const MAX_AGE = 60 * 60 * 24 * 30 // 30 days

export interface SessionUser {
  id: number
  email: string
  name: string | null
}

function secret(): Uint8Array {
  const s = process.env.JWT_SECRET
  if (!s || s.length < 32) throw new Error('JWT_SECRET must be set (at least 32 characters)')
  return new TextEncoder().encode(s)
}

function isSecure(req: Request): boolean {
  return new URL(req.url).protocol === 'https:'
}

export async function sessionCookie(req: Request, user: SessionUser): Promise<string> {
  const token = await new SignJWT({ email: user.email, name: user.name })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret())
  return [
    `${COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${MAX_AGE}`,
    isSecure(req) ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ')
}

export function clearCookie(req: Request): string {
  return [`${COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0', isSecure(req) ? 'Secure' : '']
    .filter(Boolean)
    .join('; ')
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get('cookie')
  if (!header) return undefined
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return v.join('=')
  }
  return undefined
}

export async function currentUser(req: Request): Promise<SessionUser | null> {
  const token = readCookie(req, COOKIE)
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] })
    const id = Number(payload.sub)
    if (!Number.isInteger(id)) return null
    return { id, email: String(payload.email), name: (payload.name as string | null) ?? null }
  } catch {
    return null
  }
}

export function normalizeEmail(email: unknown): string | null {
  if (typeof email !== 'string') return null
  const e = email.trim().toLowerCase()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254 ? e : null
}
