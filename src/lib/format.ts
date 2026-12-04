import type { SetLog } from '../types'

export function formatWeight(kg: number | null | undefined): string {
  if (kg === null || kg === undefined) return '—'
  return String(Math.round(kg * 100) / 100)
}

export function formatSet(s: Pick<SetLog, 'weight' | 'reps' | 'seconds'>): string {
  if (s.seconds !== null && s.seconds !== undefined) {
    return s.weight ? `${formatWeight(s.weight)} kg · ${s.seconds}s` : `${s.seconds}s`
  }
  if (s.weight) return `${formatWeight(s.weight)} × ${s.reps ?? '—'}`
  return `${s.reps ?? '—'} reps`
}

export function formatDuration(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60000))
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)}h ${min % 60}m`
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Date(iso).toLocaleDateString(undefined, opts)
}

export function relativeDay(iso: string): string {
  const d = new Date(iso)
  const today = new Date()
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((start(today) - start(d)) / 86400000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return formatDate(iso)
}

/** Total kg lifted: weight × reps over all weighted sets. */
export function volume(sets: SetLog[]): number {
  return sets.reduce((sum, s) => sum + (s.weight && s.reps ? s.weight * s.reps : 0), 0)
}
