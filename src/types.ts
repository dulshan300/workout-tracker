export interface User {
  id: number
  email: string
  name: string | null
}

export interface SetLog {
  exercise: string
  setIndex: number
  weight: number | null
  reps: number | null
  seconds: number | null
}

export interface Session {
  /** Server id, or the client id while waiting to sync. */
  id: number | string
  workout: string
  startedAt: string
  finishedAt: string
  sets: SetLog[]
  pending?: boolean
}
