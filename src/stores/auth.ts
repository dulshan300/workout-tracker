import { reactive } from 'vue'
import { api, ApiError } from '../lib/api'
import type { User } from '../types'

const CACHE = 'wt:user'

function cached(): User | null {
  try {
    return JSON.parse(localStorage.getItem(CACHE) ?? 'null')
  } catch {
    return null
  }
}

export const auth = reactive({
  /** Cached so the app opens offline; verified with the server on load. */
  user: cached() as User | null,
  checked: false,
})

function setUser(user: User | null) {
  auth.user = user
  if (user) localStorage.setItem(CACHE, JSON.stringify(user))
  else localStorage.removeItem(CACHE)
}

let checking: Promise<void> | undefined

export function checkSession(): Promise<void> {
  checking ??= api<{ user: User }>('auth/me')
    .then(({ user }) => setUser(user))
    .catch((e) => {
      // Offline: keep the cached user so logged workouts can still be recorded.
      if (e instanceof ApiError && e.status === 401) setUser(null)
    })
    .finally(() => {
      auth.checked = true
    })
  return checking
}

export async function login(email: string, password: string) {
  const { user } = await api<{ user: User }>('auth/login', { method: 'POST', body: { email, password } })
  setUser(user)
}

export async function register(name: string, email: string, password: string) {
  const { user } = await api<{ user: User }>('auth/register', { method: 'POST', body: { name, email, password } })
  setUser(user)
}

export async function logout() {
  await api('auth/logout', { method: 'POST' }).catch(() => {})
  setUser(null)
  localStorage.removeItem('wt:sessions')
  localStorage.removeItem('wt:active')
  localStorage.removeItem('wt:pending')
  checking = undefined
}
