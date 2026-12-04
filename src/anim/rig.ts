/**
 * A tiny 2D figure rig for exercise animations.
 *
 * Coordinates are SVG user units in a 200×150 viewBox, y pointing down, floor at y = FLOOR.
 * Angles are degrees in SVG orientation: 0 = right, 90 = down, -90 = up.
 * Side views face right. Front views mirror the left limbs unless they are given explicitly.
 */

export type Vec = [number, number]

export const FLOOR = 140
export const L = { torso: 36, neck: 12, head: 8, upperArm: 21, forearm: 19, thigh: 26, shin: 25, foot: 9 }

export interface Pose {
  /** Hip position, or use `ankle` to plant the (near) foot and solve the leg upward. */
  hip?: Vec
  ankle?: Vec
  torso: number
  /** Arm: either angles, or a hand target solved with IK (bend: which way the elbow points). */
  ua?: number
  fa?: number
  hand?: Vec
  elbowBend?: 1 | -1
  /** Leg: either angles, or an ankle target solved with IK. */
  th?: number
  sh?: number
  foot?: Vec
  kneeBend?: 1 | -1
  ft?: number
  /** Far-side limbs. Defaults: side view = same as near; front view = mirrored. */
  ua2?: number
  fa2?: number
  hand2?: Vec
  th2?: number
  sh2?: number
  foot2?: Vec
  ft2?: number
}

export interface Joints {
  hip: Vec
  shoulder: Vec
  head: Vec
  elbow: Vec
  wrist: Vec
  knee: Vec
  ankle: Vec
  toe: Vec
  elbow2: Vec
  wrist2: Vec
  knee2: Vec
  ankle2: Vec
  toe2: Vec
  /** Front view only: shoulder/hip points for each side. */
  shoulderR: Vec
  shoulderL: Vec
  hipR: Vec
  hipL: Vec
}

const rad = (d: number) => (d * Math.PI) / 180
export const dir = (a: number, len = 1): Vec => [Math.cos(rad(a)) * len, Math.sin(rad(a)) * len]
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]]
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]]
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const lerpV = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]
const angleOf = (v: Vec) => (Math.atan2(v[1], v[0]) * 180) / Math.PI

/** Two-bone IK: returns the middle joint and the (reachable) end point. */
function ik(root: Vec, target: Vec, l1: number, l2: number, bend: 1 | -1): [Vec, Vec] {
  const d = sub(target, root)
  const dist = Math.min(Math.max(Math.hypot(d[0], d[1]), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01)
  const base = angleOf(d)
  const a = (Math.acos((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)) * 180) / Math.PI
  const mid = add(root, dir(base + bend * a, l1))
  const end = add(mid, dir(angleOf(sub(target, mid)), l2))
  return [mid, end]
}

function arm(shoulder: Vec, ua: number | undefined, fa: number | undefined, hand: Vec | undefined, bend: 1 | -1) {
  if (hand) return ik(shoulder, hand, L.upperArm, L.forearm, bend)
  const elbow = add(shoulder, dir(ua ?? 90, L.upperArm))
  return [elbow, add(elbow, dir(fa ?? 90, L.forearm))] as [Vec, Vec]
}

function leg(hip: Vec, th: number | undefined, sh: number | undefined, foot: Vec | undefined, bend: 1 | -1) {
  if (foot) return ik(hip, foot, L.thigh, L.shin, bend)
  const knee = add(hip, dir(th ?? 90, L.thigh))
  return [knee, add(knee, dir(sh ?? 90, L.shin))] as [Vec, Vec]
}

const mirror = (a: number | undefined) => (a === undefined ? undefined : 180 - a)

export function solve(p: Pose, view: 'side' | 'front'): Joints {
  const front = view === 'front'
  let hip: Vec
  if (p.ankle) {
    // Plant the near ankle and walk the leg up to the hip.
    const knee = sub(p.ankle, dir(p.sh ?? 90, L.shin))
    hip = sub(knee, dir(p.th ?? 90, L.thigh))
    if (front) hip = add(hip, [-7, 0])
  } else {
    hip = p.hip ?? [100, 89]
  }

  const shoulder = add(hip, dir(p.torso, L.torso))
  const head = add(shoulder, dir(p.torso, L.neck))
  const shoulderR: Vec = front ? add(shoulder, [11, 3]) : shoulder
  const shoulderL: Vec = front ? add(shoulder, [-11, 3]) : shoulder
  const hipR: Vec = front ? add(hip, [7, 0]) : hip
  const hipL: Vec = front ? add(hip, [-7, 0]) : hip

  const eb = p.elbowBend ?? 1
  const kb = p.kneeBend ?? -1
  const [elbow, wrist] = arm(shoulderR, p.ua, p.fa, p.hand, eb)
  const [knee, ankle] = leg(hipR, p.th, p.sh, p.foot, kb)

  const ua2 = p.ua2 ?? (front ? mirror(p.ua) : p.ua)
  const fa2 = p.fa2 ?? (front ? mirror(p.fa) : p.fa)
  const th2 = p.th2 ?? (front ? mirror(p.th) : p.th)
  const sh2 = p.sh2 ?? (front ? mirror(p.sh) : p.sh)
  const hand2 = p.hand2 ?? (p.ua2 === undefined && !front ? p.hand : undefined)
  const foot2 = p.foot2 ?? (p.th2 === undefined && !front ? p.foot : undefined)
  const [elbow2, wrist2] = arm(shoulderL, ua2, fa2, hand2, front ? (-eb as 1 | -1) : eb)
  const [knee2, ankle2] = leg(hipL, th2, sh2, foot2, front ? (-kb as 1 | -1) : kb)

  const ft = p.ft ?? (front ? 90 : 0)
  const ft2 = p.ft2 ?? (front ? 90 : ft)
  return {
    hip,
    shoulder,
    head,
    elbow,
    wrist,
    knee,
    ankle,
    toe: add(ankle, dir(ft, front ? 2 : L.foot)),
    elbow2,
    wrist2,
    knee2,
    ankle2,
    toe2: add(ankle2, dir(ft2, front ? 2 : L.foot)),
    shoulderR,
    shoulderL,
    hipR,
    hipL,
  }
}

/** Interpolates every numeric field of two poses (vectors component-wise). */
export function blend(a: Pose, b: Pose, t: number): Pose {
  const out: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Pose>
  for (const k of keys) {
    const va = a[k]
    const vb = b[k] ?? va
    const from = va ?? vb
    if (Array.isArray(from) && Array.isArray(vb)) out[k] = lerpV(from as Vec, vb as Vec, t)
    else if (typeof from === 'number' && typeof vb === 'number') {
      out[k] = k === 'elbowBend' || k === 'kneeBend' ? from : lerp(from, vb, t)
    }
  }
  return out as unknown as Pose
}

/** Smooth rep cycle: hold at start, move, hold at end, return. Returns 0..1. */
export function repPhase(time: number, period: number): number {
  const u = (time % period) / period
  const ease = (x: number) => (1 - Math.cos(Math.PI * x)) / 2
  if (u < 0.1) return 0
  if (u < 0.45) return ease((u - 0.1) / 0.35)
  if (u < 0.55) return 1
  if (u < 0.95) return 1 - ease((u - 0.55) / 0.4)
  return 0
}
