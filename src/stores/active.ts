import { computed, reactive, watch } from 'vue'
import { EXERCISES, workoutByKey } from '../data/plan'
import type { SetLog } from '../types'
import { lastPerformance, saveSession } from './history'

const KEY = 'wt:active'
const REST_KEY = 'wt:rest'

export interface ActiveSet {
  weight: string
  reps: string
  done: boolean
}

export interface ActiveItem {
  /** Exercise being done (may be the item's alternative, e.g. lat pulldown instead of pull-ups). */
  exercise: string
  sets: ActiveSet[]
}

export interface ActiveWorkout {
  clientId: string
  workout: string
  startedAt: string
  items: ActiveItem[]
  restEndsAt: number | null
  restTotal: number
  /** A running hold timer (plank). */
  hold: { item: number; set: number; startedAt: number } | null
}

function load(): ActiveWorkout | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

export const state = reactive({
  active: load(),
  restSeconds: Number(localStorage.getItem(REST_KEY)) || 90,
})

watch(
  () => state.active,
  (a) => (a ? localStorage.setItem(KEY, JSON.stringify(a)) : localStorage.removeItem(KEY)),
  { deep: true },
)
watch(
  () => state.restSeconds,
  (s) => localStorage.setItem(REST_KEY, String(s)),
)

function uid() {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function prefill(exercise: string, count: number): ActiveSet[] {
  const last = lastPerformance(exercise)?.sets ?? []
  return Array.from({ length: count }, (_, i) => {
    const prev = last[i] ?? last[last.length - 1]
    return { weight: prev?.weight ? String(prev.weight) : '', reps: '', done: false }
  })
}

export function startWorkout(key: string) {
  const w = workoutByKey(key)
  if (!w) return
  state.active = {
    clientId: uid(),
    workout: key,
    startedAt: new Date().toISOString(),
    items: w.items.map((it) => ({ exercise: it.exercise, sets: prefill(it.exercise, it.sets) })),
    restEndsAt: null,
    restTotal: state.restSeconds,
    hold: null,
  }
}

export function swapExercise(itemIndex: number, exercise: string) {
  const a = state.active
  const item = a?.items[itemIndex]
  if (!a || !item || !EXERCISES[exercise]) return
  item.exercise = exercise
  item.sets = prefill(exercise, item.sets.length)
}

export function startRest(seconds = state.restSeconds) {
  if (!state.active) return
  state.active.restTotal = seconds
  state.active.restEndsAt = Date.now() + seconds * 1000
}

export function adjustRest(delta: number) {
  const a = state.active
  if (!a?.restEndsAt) return
  a.restEndsAt = Math.max(Date.now(), a.restEndsAt + delta * 1000)
  a.restTotal = Math.max(15, a.restTotal + delta)
  state.restSeconds = Math.min(300, Math.max(30, state.restSeconds + delta))
}

export function stopRest() {
  if (state.active) state.active.restEndsAt = null
}

export function discardWorkout() {
  state.active = null
}

export const progress = computed(() => {
  const a = state.active
  if (!a) return { done: 0, total: 0 }
  const all = a.items.flatMap((i) => i.sets)
  return { done: all.filter((s) => s.done).length, total: all.length }
})

/** Saves completed sets. Returns false if it was queued offline instead. */
export async function finishWorkout(): Promise<boolean> {
  const a = state.active
  if (!a) return true
  const w = workoutByKey(a.workout)
  const sets: SetLog[] = []
  a.items.forEach((item, idx) => {
    const timed = w?.items[idx]?.measure === 'seconds'
    item.sets.forEach((s, setIndex) => {
      if (!s.done) return
      const weight = s.weight === '' ? null : Number(s.weight)
      const value = s.reps === '' ? null : Number(s.reps)
      sets.push({
        exercise: item.exercise,
        setIndex,
        weight: weight !== null && Number.isFinite(weight) && weight > 0 ? weight : null,
        reps: timed ? null : value,
        seconds: timed ? value : null,
      })
    })
  })
  const session = { id: a.clientId, workout: a.workout, startedAt: a.startedAt, finishedAt: new Date().toISOString(), sets }
  state.active = null
  return saveSession(session)
}
