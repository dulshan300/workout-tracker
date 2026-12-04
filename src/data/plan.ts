export type Measure = 'reps' | 'seconds'

export interface Exercise {
  key: string
  name: string
  muscles: string
  /** Weight input shown? Bodyweight moves log reps (or seconds) only, with optional added weight. */
  weighted: boolean
  /** Smallest sensible load increase in kg, used for progression hints. */
  increment: number
  cues: string[]
}

export interface PlanItem {
  exercise: string
  sets: number
  min: number
  max: number
  measure: Measure
  perSide?: boolean
  note?: string
  /** Shown as the exercise name in this workout (e.g. "Pull-ups or lat pulldown"). */
  label?: string
  alternative?: string
}

export interface Workout {
  key: string
  letter: string
  name: string
  focus: string
  note?: string
  items: PlanItem[]
}

export const EXERCISES: Record<string, Exercise> = {
  'bench-press': {
    key: 'bench-press',
    name: 'Barbell bench press',
    muscles: 'Chest · Front delts · Triceps',
    weighted: true,
    increment: 2.5,
    cues: ['Shoulder blades squeezed back and down', 'Lower the bar to mid-chest under control', 'Feet planted, press up and slightly back'],
  },
  'lat-pulldown': {
    key: 'lat-pulldown',
    name: 'Lat pulldown',
    muscles: 'Lats · Upper back · Biceps',
    weighted: true,
    increment: 2.5,
    cues: ['Slight lean back, chest up', 'Pull the bar to the upper chest, elbows down', 'Control the bar all the way up'],
  },
  squat: {
    key: 'squat',
    name: 'Squat',
    muscles: 'Quads · Glutes · Core',
    weighted: true,
    increment: 2.5,
    cues: ['Brace before every rep', 'Hips and knees bend together, knees track over toes', 'Drive up through the whole foot'],
  },
  'seated-cable-row': {
    key: 'seated-cable-row',
    name: 'Seated cable row',
    muscles: 'Mid back · Lats · Rear delts',
    weighted: true,
    increment: 2.5,
    cues: ['Sit tall, small knee bend', 'Pull the handle to your lower ribs', 'Squeeze shoulder blades, then reach forward slowly'],
  },
  'dumbbell-lateral-raise': {
    key: 'dumbbell-lateral-raise',
    name: 'Dumbbell lateral raise',
    muscles: 'Side delts',
    weighted: true,
    increment: 1,
    cues: ['Slight bend in the elbows', 'Raise out to the sides to shoulder height', 'Lead with the elbows, no swinging'],
  },
  'rope-triceps-pushdown': {
    key: 'rope-triceps-pushdown',
    name: 'Rope triceps pushdown',
    muscles: 'Triceps',
    weighted: true,
    increment: 2.5,
    cues: ['Elbows pinned to your sides', 'Push down and spread the rope at the bottom', 'Let the forearms rise only to about chest height'],
  },
  'romanian-deadlift': {
    key: 'romanian-deadlift',
    name: 'Romanian deadlift',
    muscles: 'Hamstrings · Glutes · Lower back',
    weighted: true,
    increment: 2.5,
    cues: ['Soft knees, push the hips back', 'Keep the bar close to your legs, back flat', 'Stop when the hamstrings are stretched, then squeeze glutes up'],
  },
  'incline-dumbbell-press': {
    key: 'incline-dumbbell-press',
    name: 'Incline dumbbell press',
    muscles: 'Upper chest · Front delts · Triceps',
    weighted: true,
    increment: 1,
    cues: ['Bench at 15–30°, not 45°', 'Lower the dumbbells to upper-chest level', 'Press up and slightly in, shoulders kept down'],
  },
  'leg-curl': {
    key: 'leg-curl',
    name: 'Leg curl',
    muscles: 'Hamstrings',
    weighted: true,
    increment: 2.5,
    cues: ['Knees lined up with the machine pivot', 'Curl all the way, squeeze briefly', 'Slow on the way back'],
  },
  'dumbbell-shoulder-press': {
    key: 'dumbbell-shoulder-press',
    name: 'Dumbbell shoulder press',
    muscles: 'Shoulders · Triceps',
    weighted: true,
    increment: 1,
    cues: ['Back against the pad, core braced', 'Start with dumbbells at shoulder height', 'Press overhead without arching your lower back'],
  },
  'hammer-curl': {
    key: 'hammer-curl',
    name: 'Hammer curl',
    muscles: 'Biceps · Brachialis · Forearms',
    weighted: true,
    increment: 1,
    cues: ['Palms face each other throughout', 'Elbows stay at your sides', 'Lower slowly, no swinging'],
  },
  plank: {
    key: 'plank',
    name: 'Plank',
    muscles: 'Core',
    weighted: false,
    increment: 0,
    cues: ['Elbows under shoulders', 'Straight line from head to heels', 'Squeeze glutes and brace, breathe steadily'],
  },
  'leg-press': {
    key: 'leg-press',
    name: 'Leg press',
    muscles: 'Quads · Glutes',
    weighted: true,
    increment: 5,
    cues: ['Feet shoulder-width, mid-platform', 'Lower until knees reach about 90°', 'Press without locking the knees out hard'],
  },
  'dumbbell-chest-press': {
    key: 'dumbbell-chest-press',
    name: 'Dumbbell chest press',
    muscles: 'Chest · Front delts · Triceps',
    weighted: true,
    increment: 1,
    cues: ['Shoulder blades back and down on the bench', 'Lower to chest level, elbows about 45° from the body', 'Press up until arms are straight'],
  },
  'pull-up': {
    key: 'pull-up',
    name: 'Pull-up',
    muscles: 'Lats · Upper back · Biceps',
    weighted: false,
    increment: 2.5,
    cues: ['Start from a full hang', 'Pull until your chin clears the bar', 'Lower all the way under control'],
  },
  'walking-lunge': {
    key: 'walking-lunge',
    name: 'Walking lunges',
    muscles: 'Quads · Glutes · Hamstrings',
    weighted: true,
    increment: 1,
    cues: ['Long step, torso upright', 'Back knee drops toward the floor', 'Drive through the front heel into the next step'],
  },
  'leg-extension': {
    key: 'leg-extension',
    name: 'Leg extensions',
    muscles: 'Quads',
    weighted: true,
    increment: 2.5,
    cues: ['Knee lined up with the machine pivot', 'Straighten fully and squeeze', 'Lower slowly'],
  },
  'face-pull': {
    key: 'face-pull',
    name: 'Face pulls',
    muscles: 'Rear delts · Upper back',
    weighted: true,
    increment: 2.5,
    cues: ['Cable at face height', 'Pull the rope toward your forehead, elbows high', 'Pull the rope ends apart at the end'],
  },
  'cable-lateral-raise': {
    key: 'cable-lateral-raise',
    name: 'Cable lateral raise',
    muscles: 'Side delts',
    weighted: true,
    increment: 1,
    cues: ['Cable from a low pulley across the body', 'Raise out to shoulder height', 'Slow, controlled lowering'],
  },
  'cable-crunch': {
    key: 'cable-crunch',
    name: 'Cable crunch',
    muscles: 'Abs',
    weighted: true,
    increment: 2.5,
    cues: ['Kneel, rope held beside your head', 'Curl your ribs toward your hips', 'Keep the hips still, the abs do the work'],
  },
}

export const WORKOUTS: Workout[] = [
  {
    key: 'a',
    letter: 'A',
    name: 'Workout A',
    focus: 'Strength emphasis',
    items: [
      { exercise: 'bench-press', sets: 3, min: 8, max: 12, measure: 'reps' },
      { exercise: 'lat-pulldown', sets: 3, min: 8, max: 12, measure: 'reps' },
      { exercise: 'squat', sets: 3, min: 8, max: 12, measure: 'reps' },
      { exercise: 'seated-cable-row', sets: 2, min: 10, max: 12, measure: 'reps' },
      { exercise: 'dumbbell-lateral-raise', sets: 3, min: 12, max: 15, measure: 'reps' },
      { exercise: 'rope-triceps-pushdown', sets: 2, min: 10, max: 15, measure: 'reps' },
    ],
  },
  {
    key: 'b',
    letter: 'B',
    name: 'Workout B',
    focus: 'Upper body + posterior chain',
    note: 'Keep the incline bench at 15–30°. At 45° the front shoulders took over.',
    items: [
      { exercise: 'romanian-deadlift', sets: 3, min: 8, max: 12, measure: 'reps' },
      {
        exercise: 'incline-dumbbell-press',
        sets: 3,
        min: 8,
        max: 12,
        measure: 'reps',
        note: 'Bench at 15–30°, not 45°. At 45° the front shoulders took over.',
      },
      { exercise: 'seated-cable-row', sets: 3, min: 10, max: 12, measure: 'reps' },
      { exercise: 'leg-curl', sets: 2, min: 10, max: 15, measure: 'reps' },
      { exercise: 'dumbbell-shoulder-press', sets: 2, min: 8, max: 12, measure: 'reps' },
      { exercise: 'hammer-curl', sets: 2, min: 10, max: 12, measure: 'reps' },
      { exercise: 'plank', sets: 3, min: 30, max: 45, measure: 'seconds' },
    ],
  },
  {
    key: 'c',
    letter: 'C',
    name: 'Workout C',
    focus: 'Legs + chest + back',
    items: [
      { exercise: 'leg-press', sets: 3, min: 10, max: 12, measure: 'reps' },
      { exercise: 'dumbbell-chest-press', sets: 3, min: 10, max: 12, measure: 'reps' },
      {
        exercise: 'pull-up',
        sets: 3,
        min: 8,
        max: 12,
        measure: 'reps',
        label: 'Pull-ups or lat pulldown',
        alternative: 'lat-pulldown',
      },
      { exercise: 'walking-lunge', sets: 2, min: 10, max: 10, measure: 'reps', perSide: true },
      { exercise: 'leg-extension', sets: 2, min: 12, max: 15, measure: 'reps' },
      { exercise: 'face-pull', sets: 2, min: 12, max: 15, measure: 'reps' },
      { exercise: 'cable-lateral-raise', sets: 2, min: 12, max: 15, measure: 'reps' },
      { exercise: 'cable-crunch', sets: 3, min: 12, max: 15, measure: 'reps' },
    ],
  },
]

export const workoutByKey = (key: string) => WORKOUTS.find((w) => w.key === key)

export function targetLabel(item: PlanItem): string {
  const range = item.min === item.max ? `${item.min}` : `${item.min}–${item.max}`
  if (item.measure === 'seconds') return `${item.sets} × ${range} sec`
  return `${item.sets} × ${range}${item.perSide ? ' each leg' : ''}`
}
