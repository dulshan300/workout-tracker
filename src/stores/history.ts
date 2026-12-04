import { computed, reactive } from 'vue'
import { api } from '../lib/api'
import { EXERCISES, WORKOUTS } from '../data/plan'
import type { Session, SetLog } from '../types'

const CACHE = 'wt:sessions'
const PENDING = 'wt:pending'

function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '') ?? fallback
  } catch {
    return fallback
  }
}

export const history = reactive({
  sessions: read<Session[]>(CACHE, []),
  /** Finished workouts not yet saved to the server (offline at the gym). */
  pending: read<(Session & { id: string })[]>(PENDING, []),
  loading: false,
  loaded: false,
  error: '',
})

function persist() {
  localStorage.setItem(CACHE, JSON.stringify(history.sessions))
  localStorage.setItem(PENDING, JSON.stringify(history.pending))
}

export async function loadHistory() {
  history.loading = true
  history.error = ''
  try {
    await syncPending()
    const { sessions } = await api<{ sessions: Session[] }>('sessions')
    history.sessions = sessions
    history.loaded = true
    persist()
  } catch (e) {
    history.error = (e as Error).message
  } finally {
    history.loading = false
  }
}

let syncing = false
export async function syncPending(): Promise<boolean> {
  if (syncing || history.pending.length === 0) return history.pending.length === 0
  syncing = true
  try {
    while (history.pending.length) {
      const s = history.pending[0]!
      await api('sessions', {
        method: 'POST',
        body: { clientId: s.id, workout: s.workout, startedAt: s.startedAt, finishedAt: s.finishedAt, sets: s.sets },
      })
      history.pending.shift()
      persist()
    }
    return true
  } catch {
    return false
  } finally {
    syncing = false
  }
}

/** Queues a finished workout and tries to save it right away. */
export async function saveSession(session: Session & { id: string }): Promise<boolean> {
  history.pending.push(session)
  persist()
  const ok = await syncPending()
  if (ok) await loadHistory()
  return ok
}

export async function deleteSession(id: number) {
  await api(`sessions?id=${id}`, { method: 'DELETE' })
  history.sessions = history.sessions.filter((s) => s.id !== id)
  persist()
}

/** Saved sessions plus unsynced ones, newest first. */
export const allSessions = computed<Session[]>(() =>
  [...history.pending.map((s) => ({ ...s, pending: true })), ...history.sessions].sort(
    (a, b) => +new Date(b.startedAt) - +new Date(a.startedAt),
  ),
)

/** Next workout in the A → B → C rotation. */
export const nextWorkoutKey = computed(() => {
  const last = allSessions.value[0]
  if (!last) return WORKOUTS[0]!.key
  const i = WORKOUTS.findIndex((w) => w.key === last.workout)
  return WORKOUTS[(i + 1) % WORKOUTS.length]!.key
})

/** Sets from the most recent session that included this exercise. */
export function lastPerformance(exercise: string): { date: string; sets: SetLog[] } | null {
  for (const s of allSessions.value) {
    const sets = s.sets.filter((x) => x.exercise === exercise)
    if (sets.length) return { date: s.startedAt, sets: sets.sort((a, b) => a.setIndex - b.setIndex) }
  }
  return null
}

export type SeriesUnit = 'kg' | 's' | 'reps'

/** What an exercise's progress is measured in, so one chart never mixes units. */
export function seriesUnit(exercise: string): SeriesUnit {
  if (exercise === 'plank') return 's'
  return EXERCISES[exercise]?.weighted ? 'kg' : 'reps'
}

export interface ExercisePoint {
  date: string
  /** Heaviest weight (kg), longest hold (s) or most reps in the session. */
  top: number
  topSet: SetLog
  sets: SetLog[]
}

/** One point per session for an exercise, oldest first. */
export function exerciseSeries(exercise: string): ExercisePoint[] {
  const unit = seriesUnit(exercise)
  const value = (x: SetLog) => (unit === 'kg' ? x.weight : unit === 's' ? x.seconds : x.reps) ?? 0
  // Ties on weight go to the set with more reps.
  const score = (x: SetLog) => value(x) * 1000 + (unit === 'kg' ? (x.reps ?? 0) : 0)
  const out: ExercisePoint[] = []
  for (const s of allSessions.value) {
    const sets = s.sets.filter((x) => x.exercise === exercise)
    if (!sets.length) continue
    const topSet = sets.reduce((best, x) => (score(x) > score(best) ? x : best))
    // A weighted exercise logged without any weight has nothing to plot.
    if (value(topSet) <= 0) continue
    out.push({ date: s.startedAt, top: value(topSet), topSet, sets: [...sets].sort((a, b) => a.setIndex - b.setIndex) })
  }
  return out.reverse()
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', async () => {
    if (history.pending.length && (await syncPending())) await loadHistory()
  })
}
