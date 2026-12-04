import { FLOOR, add, dir, type Joints, type Pose, type Vec } from './rig'

export type ShapeClass = 'machine' | 'pad' | 'weight' | 'cable' | 'bar' | 'label'

export interface Shape {
  tag: 'line' | 'circle' | 'rect' | 'path' | 'text'
  cls: ShapeClass
  attrs: Record<string, string | number>
  text?: string
}

export interface ExerciseAnim {
  view: 'side' | 'front'
  /** Seconds per full rep cycle. */
  period: number
  start: Pose
  end: Pose
  /** Drawn behind the figure (benches, machines). */
  back?: (j: Joints) => Shape[]
  /** Drawn in front of the figure (weights, cables, handles). */
  front?: (j: Joints) => Shape[]
}

// ── shape helpers ────────────────────────────────────────────────────────────
const r1 = (n: number) => Math.round(n * 10) / 10
/** Direction from a to b, in degrees. */
const angle = (a: Vec, b: Vec) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
const line = (a: Vec, b: Vec, cls: ShapeClass, w?: number): Shape => ({
  tag: 'line',
  cls,
  attrs: { x1: r1(a[0]), y1: r1(a[1]), x2: r1(b[0]), y2: r1(b[1]), ...(w ? { 'stroke-width': w } : {}) },
})
const circle = (c: Vec, r: number, cls: ShapeClass): Shape => ({
  tag: 'circle',
  cls,
  attrs: { cx: r1(c[0]), cy: r1(c[1]), r },
})
const rect = (x: number, y: number, w: number, h: number, cls: ShapeClass, rx = 2): Shape => ({
  tag: 'rect',
  cls,
  attrs: { x, y, width: w, height: h, rx },
})
const text = (at: Vec, t: string): Shape => ({ tag: 'text', cls: 'label', attrs: { x: at[0], y: at[1] }, text: t })

/** Barbell or dumbbell seen end-on: a plate. */
const plate = (at: Vec, r = 11): Shape[] => [circle(at, r, 'weight'), circle(at, 2, 'bar')]
/** Dumbbell seen from the side, its handle along `angle`. */
const dumbbell = (at: Vec, angle: number): Shape[] => {
  const a = add(at, dir(angle, 6))
  const b = add(at, dir(angle, -6))
  return [line(a, b, 'bar', 2.5), line(add(a, dir(angle, 1.5)), add(a, dir(angle, 4.5)), 'weight', 7), line(add(b, dir(angle, -1.5)), add(b, dir(angle, -4.5)), 'weight', 7)]
}
const cable = (from: Vec, to: Vec): Shape[] => [line(from, to, 'cable'), circle(from, 3.5, 'machine')]
/** A cable machine column with a pulley at `pulley`. */
const column = (x: number, pulley: Vec): Shape[] => [
  line([x, FLOOR], [x, 10], 'machine', 6),
  line([x, pulley[1]], [pulley[0], pulley[1]], 'machine', 3),
]
const seat = (x1: number, x2: number, y: number, leg = true): Shape[] => [
  rect(x1, y, x2 - x1, 5, 'pad'),
  ...(leg ? [line([(x1 + x2) / 2, y + 5], [(x1 + x2) / 2, FLOOR], 'machine', 4)] : []),
]
const flatBench = (): Shape[] => [
  rect(52, 111, 92, 6, 'pad'),
  line([62, 117], [62, FLOOR], 'machine', 4),
  line([134, 117], [134, FLOOR], 'machine', 4),
]

// ── shared poses ─────────────────────────────────────────────────────────────
const standing: Pose = { ankle: [100, 137], torso: -90, th: 90, sh: 90, ua: 92, fa: 90 }
const benchBody: Pose = { hip: [120, 104], torso: 180, th: 25, sh: 95, ft: -10 }

export const ANIMS: Record<string, ExerciseAnim> = {
  'bench-press': {
    view: 'side',
    period: 3.2,
    start: { ...benchBody, ua: -82, fa: -90 },
    end: { ...benchBody, ua: 62, fa: -84 },
    back: flatBench,
    front: (j) => plate(j.wrist, 12),
  },

  'dumbbell-chest-press': {
    view: 'side',
    period: 3.2,
    start: { ...benchBody, ua: -82, fa: -90 },
    end: { ...benchBody, ua: 70, fa: -80 },
    back: flatBench,
    front: (j) => plate(j.wrist, 7),
  },

  'incline-dumbbell-press': {
    view: 'side',
    period: 3.2,
    start: { hip: [110, 112], torso: -155, th: 5, sh: 92, ft: -10, ua: 70, fa: -85 },
    end: { hip: [110, 112], torso: -155, th: 5, sh: 92, ft: -10, ua: -82, fa: -88 },
    back: (j) => {
      const off = dir(115, 7)
      const hinge = add(j.hip, off)
      const top = add(add(j.head, off), dir(-155, 4))
      return [
        line(hinge, top, 'pad', 7),
        line([hinge[0], hinge[1]], [hinge[0] + 24, hinge[1]], 'pad', 7),
        line([hinge[0] + 6, hinge[1] + 3], [hinge[0] + 6, FLOOR], 'machine', 4),
        line([top[0] + 8, top[1] + 4], [top[0] + 8, FLOOR], 'machine', 4),
        text([hinge[0] - 70, hinge[1] + 16], '15–30°'),
      ]
    },
    front: (j) => plate(j.wrist, 7),
  },

  'lat-pulldown': {
    view: 'side',
    period: 3,
    start: { hip: [95, 114], torso: -100, th: 0, sh: 90, hand: [92, 40], elbowBend: 1 },
    end: { hip: [95, 114], torso: -100, th: 0, sh: 90, hand: [102, 82], elbowBend: 1 },
    back: (j) => [
      ...seat(78, 112, 120),
      line([146, FLOOR], [146, 8], 'machine', 6),
      line([146, 10], [88, 10], 'machine', 3),
      circle(add(j.knee, [-4, -9]), 5, 'pad'),
    ],
    front: (j) => [...cable([88, 12], j.wrist), line(add(j.wrist, [-7, -1]), add(j.wrist, [7, 1]), 'bar', 3)],
  },

  'pull-up': {
    view: 'side',
    period: 3,
    start: { hip: [106, 94], torso: -90, th: 80, sh: 150, hand: [108, 17], elbowBend: 1 },
    end: { hip: [98, 60], torso: -84, th: 80, sh: 150, hand: [108, 17], elbowBend: 1 },
    back: () => [line([150, FLOOR], [150, 10], 'machine', 6), line([150, 17], [100, 17], 'machine', 3)],
    front: () => [circle([108, 17], 3.5, 'bar')],
  },

  squat: {
    view: 'side',
    period: 3.4,
    start: { ankle: [100, 137], torso: -90, th: 90, sh: 90, ua: 135, fa: -60 },
    end: { ankle: [100, 137], torso: -50, th: 10, sh: 115, ua: 175, fa: -20 },
    back: (j) => plate(add(j.shoulder, dir(angle(j.hip, j.shoulder) - 90, 6)), 13),
  },

  'romanian-deadlift': {
    view: 'side',
    period: 3.6,
    start: { ankle: [100, 137], torso: -90, th: 90, sh: 90, ua: 92, fa: 90 },
    end: { ankle: [100, 137], torso: -30, th: 50, sh: 97, ua: 105, fa: 105 },
    front: (j) => plate(j.wrist, 12),
  },

  'seated-cable-row': {
    view: 'side',
    period: 3,
    start: { hip: [80, 116], torso: -70, foot: [129, 120], ft: -80, hand: [128, 96], elbowBend: 1 },
    end: { hip: [80, 116], torso: -95, foot: [129, 120], ft: -80, hand: [86, 98], elbowBend: 1 },
    back: () => [rect(52, 122, 58, 5, 'pad'), line([80, 127], [80, FLOOR], 'machine', 4), line([134, 104], [134, 132], 'pad', 5), line([146, FLOOR], [146, 70], 'machine', 6)],
    front: (j) => [...cable([142, 108], j.wrist), line(add(j.wrist, [0, -5]), add(j.wrist, [0, 5]), 'bar', 3)],
  },

  'dumbbell-lateral-raise': {
    view: 'front',
    period: 2.8,
    start: { hip: [100, 89], torso: -90, th: 86, sh: 90, ua: 80, fa: 84 },
    end: { hip: [100, 89], torso: -90, th: 86, sh: 90, ua: -3, fa: 6 },
    front: (j) => [...plate(j.wrist, 5.5), ...plate(j.wrist2, 5.5)],
  },

  'cable-lateral-raise': {
    view: 'front',
    period: 2.8,
    start: { hip: [100, 89], torso: -90, th: 86, sh: 90, ua: 100, fa: 112, ua2: 120, fa2: 55 },
    end: { hip: [100, 89], torso: -90, th: 86, sh: 90, ua: -4, fa: 4, ua2: 120, fa2: 55 },
    back: () => [line([46, FLOOR], [46, 20], 'machine', 6)],
    front: (j) => [...cable([50, 132], j.wrist), circle(j.wrist, 3, 'bar')],
  },

  'rope-triceps-pushdown': {
    view: 'side',
    period: 2.6,
    start: { ankle: [92, 137], torso: -80, th: 92, sh: 90, ua: 80, fa: -40 },
    end: { ankle: [92, 137], torso: -80, th: 92, sh: 90, ua: 80, fa: 80 },
    back: () => column(148, [134, 22]),
    front: (j) => [...cable([134, 22], j.wrist), line(j.wrist, add(j.wrist, [-1, 7]), 'bar', 3), circle(add(j.wrist, [-1, 8]), 2.2, 'bar')],
  },

  'leg-curl': {
    view: 'side',
    period: 2.8,
    start: { hip: [88, 108], torso: -95, th: 0, sh: 3, ft: -80, ua: 70, fa: 20 },
    end: { hip: [88, 108], torso: -95, th: 0, sh: 118, ft: 30, ua: 70, fa: 20 },
    back: () => [...seat(68, 118, 114), line([78, 114], [76, 70], 'pad', 6), circle([110, 99], 5, 'pad')],
    front: (j) => {
      const a = angle(j.knee, j.ankle)
      const pad = add(j.ankle, dir(a + 90, 6))
      return [line(j.knee, pad, 'machine', 3), circle(pad, 5.5, 'pad'), circle(j.knee, 2.5, 'bar')]
    },
  },

  'leg-extension': {
    view: 'side',
    period: 2.8,
    start: { hip: [88, 108], torso: -95, th: 0, sh: 95, ft: 10, ua: 70, fa: 20 },
    end: { hip: [88, 108], torso: -95, th: 0, sh: -6, ft: -80, ua: 70, fa: 20 },
    back: () => [...seat(68, 118, 114), line([78, 114], [76, 70], 'pad', 6)],
    front: (j) => {
      const a = angle(j.knee, j.ankle)
      const pad = add(add(j.ankle, dir(a, -3)), dir(a - 90, 6))
      return [line(j.knee, pad, 'machine', 3), circle(pad, 5.5, 'pad'), circle(j.knee, 2.5, 'bar')]
    },
  },

  'leg-press': {
    view: 'side',
    period: 3.2,
    start: { hip: [78, 116], torso: -150, foot: [101, 96.7], ft: -130, ua: 60, fa: 10 },
    end: { hip: [78, 116], torso: -150, foot: [116.3, 83.9], ft: -130, ua: 60, fa: 10 },
    back: (j) => {
      const off = dir(120, 7)
      return [
        line(add(j.hip, off), add(add(j.head, off), dir(-150, 3)), 'pad', 7),
        line(add(j.hip, [-4, 7]), add(j.hip, [14, 7]), 'pad', 7),
        line(add(j.hip, [4, 10]), [82, FLOOR], 'machine', 4),
        line([96, 132], [160, 78], 'machine', 3),
        line([150, 87], [150, FLOOR], 'machine', 4),
      ]
    },
    front: (j) => {
      const c = add(j.ankle, dir(-40, 4))
      return [line(add(c, dir(50, 14)), add(c, dir(-130, 16)), 'weight', 5)]
    },
  },

  'dumbbell-shoulder-press': {
    view: 'side',
    period: 3,
    start: { hip: [92, 114], torso: -90, th: 0, sh: 90, ua: 72, fa: -88 },
    end: { hip: [92, 114], torso: -90, th: 0, sh: 90, ua: -84, fa: -88 },
    back: () => [...seat(74, 112, 120), line([82, 120], [82, 72], 'pad', 6)],
    front: (j) => plate(j.wrist, 7),
  },

  'hammer-curl': {
    view: 'side',
    period: 2.6,
    start: { ...standing, ua: 84, fa: 88 },
    end: { ...standing, ua: 84, fa: -66 },
    front: (j) => {
      const a = angle(j.elbow, j.wrist)
      return dumbbell(j.wrist, a + 90)
    },
  },

  plank: {
    view: 'side',
    period: 3.6,
    start: { hip: [93, 124], torso: -13, th: 167, sh: 168, ft: 70, ua: 90, fa: 0 },
    end: { hip: [93, 123], torso: -12.5, th: 167.5, sh: 168, ft: 70, ua: 90, fa: 0 },
    back: () => [rect(30, 138, 140, 2, 'pad', 1)],
  },

  'walking-lunge': {
    view: 'side',
    period: 3.2,
    start: { hip: [100, 95], torso: -90, foot: [124, 137], foot2: [76, 134], ft2: 50, ua: 92, fa: 90, ua2: 92, fa2: 90 },
    end: { hip: [100, 113], torso: -90, foot: [124, 137], foot2: [76, 134], ft2: 50, ua: 92, fa: 90, ua2: 92, fa2: 90 },
    front: (j) => plate(j.wrist, 6),
  },

  'face-pull': {
    view: 'side',
    period: 2.8,
    start: { ankle: [94, 137], torso: -93, th: 90, sh: 90, hand: [129, 52], elbowBend: -1 },
    end: { ankle: [94, 137], torso: -95, th: 90, sh: 90, hand: [112, 45], elbowBend: -1 },
    back: () => column(152, [140, 50]),
    front: (j) => [...cable([140, 50], j.wrist), line(j.wrist, add(j.wrist, [2, 6]), 'bar', 3)],
  },

  'cable-crunch': {
    view: 'side',
    period: 3,
    start: { hip: [78, 110], torso: -80, th: 90, sh: 180, ft: 160, ua: 40, fa: -100 },
    end: { hip: [76, 109], torso: -6, th: 88, sh: 180, ft: 160, ua: 120, fa: -20 },
    back: () => column(150, [124, 12]),
    front: (j) => cable([124, 12], j.wrist),
  },
}
