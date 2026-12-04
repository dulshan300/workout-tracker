<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import ExerciseAnimation from '../components/ExerciseAnimation.vue'
import { EXERCISES, targetLabel, workoutByKey, type PlanItem } from '../data/plan'
import { lastPerformance } from '../stores/history'
import {
  adjustRest,
  discardWorkout,
  finishWorkout,
  progress,
  startRest,
  state,
  stopRest,
  swapExercise,
  type ActiveItem,
  type ActiveSet,
} from '../stores/active'
import { formatClock, formatDuration, formatSet, volume } from '../lib/format'

const router = useRouter()
const now = ref(Date.now())
const open = ref<number | null>(null)
const showCues = ref<Record<number, boolean>>({})
const confirm = ref<'finish' | 'discard' | null>(null)
const saving = ref(false)
const summary = ref<null | { name: string; ms: number; sets: number; volume: number; synced: boolean | null }>(null)

const workout = computed(() => (state.active ? workoutByKey(state.active.workout) : undefined))

let tick: number | undefined
let wakeLock: { release: () => Promise<void> } | null = null

async function keepAwake() {
  try {
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
    if (wl && document.visibilityState === 'visible') wakeLock = await wl.request('screen')
  } catch {
    /* not supported or denied */
  }
}

onMounted(() => {
  if (!state.active) {
    void router.replace('/')
    return
  }
  tick = window.setInterval(() => (now.value = Date.now()), 250)
  open.value = firstOpenItem()
  void keepAwake()
  document.addEventListener('visibilitychange', keepAwake)
})
onBeforeUnmount(() => {
  clearInterval(tick)
  void wakeLock?.release().catch(() => {})
  document.removeEventListener('visibilitychange', keepAwake)
})

function firstOpenItem(): number {
  const i = state.active?.items.findIndex((it) => it.sets.some((s) => !s.done)) ?? -1
  return i === -1 ? 0 : i
}

const elapsed = computed(() => (state.active ? now.value - +new Date(state.active.startedAt) : 0))
const restLeft = computed(() => {
  const end = state.active?.restEndsAt
  return end ? Math.max(0, (end - now.value) / 1000) : 0
})

// Rest finished: buzz, beep, and close the timer.
watch(restLeft, (left, prev) => {
  if (prev > 0 && left === 0 && state.active?.restEndsAt) {
    navigator.vibrate?.([200, 100, 200])
    beep()
    stopRest()
  }
})

let audio: AudioContext | undefined
function beep() {
  try {
    audio ??= new AudioContext()
    const o = audio.createOscillator()
    const g = audio.createGain()
    o.frequency.value = 880
    g.gain.setValueAtTime(0.15, audio.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.5)
    o.connect(g).connect(audio.destination)
    o.start()
    o.stop(audio.currentTime + 0.5)
  } catch {
    /* audio unavailable */
  }
}

function plan(i: number): PlanItem {
  return workout.value!.items[i]!
}

function placeholderReps(i: number, si: number): string {
  const item = state.active!.items[i]!
  const last = lastPerformance(item.exercise)?.sets
  const prev = last?.[si] ?? last?.[last.length - 1]
  const p = plan(i)
  const v = p.measure === 'seconds' ? prev?.seconds : prev?.reps
  return String(v ?? p.min)
}

function hint(i: number): string | null {
  const item = state.active!.items[i]!
  const p = plan(i)
  const ex = EXERCISES[item.exercise]!
  const last = lastPerformance(item.exercise)
  if (!last) return null
  const hitTop = last.sets.length >= p.sets && last.sets.every((s) => ((p.measure === 'seconds' ? s.seconds : s.reps) ?? 0) >= p.max)
  if (!hitTop) return null
  if (p.measure === 'seconds') return `You held ${p.max}s on every set last time. Try a longer hold.`
  if (ex.weighted && last.sets[0]?.weight) return `You hit ${p.max} reps on every set last time. Try +${ex.increment} kg.`
  return `You hit ${p.max} reps on every set last time. Time to add load.`
}

function toggleSet(i: number, si: number) {
  const item = state.active!.items[i]!
  const s = item.sets[si]!
  if (s.done) {
    s.done = false
    return
  }
  if (s.reps === '') s.reps = placeholderReps(i, si)
  // Carry the weight forward to later empty sets.
  if (s.weight !== '') item.sets.slice(si + 1).forEach((n) => n.weight === '' && !n.done && (n.weight = s.weight))
  s.done = true
  navigator.vibrate?.(15)
  afterSetDone(i, item)
}

function afterSetDone(i: number, item: ActiveItem) {
  const allDone = progress.value.done === progress.value.total
  if (!allDone) startRest()
  if (item.sets.every((x) => x.done)) {
    // Move on to the next unfinished exercise.
    const next = state.active!.items.findIndex((it, idx) => idx > i && it.sets.some((x) => !x.done))
    setTimeout(() => {
      open.value = next === -1 ? firstOpenItem() : next
      document.getElementById(`item-${open.value}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 350)
  }
}

function step(s: ActiveSet, field: 'weight' | 'reps', delta: number) {
  const v = Number(s[field]) || 0
  s[field] = String(Math.max(0, Math.round((v + delta) * 100) / 100))
}

function addSet(i: number) {
  const sets = state.active!.items[i]!.sets
  const last = sets[sets.length - 1]
  sets.push({ weight: last?.weight ?? '', reps: '', done: false })
}

function removeSet(i: number) {
  const sets = state.active!.items[i]!.sets
  if (sets.length > 1 && !sets[sets.length - 1]!.done) sets.pop()
}

// Plank-style holds: a stopwatch per set.
const holdSeconds = computed(() => {
  const h = state.active?.hold
  return h ? Math.floor((now.value - h.startedAt) / 1000) : 0
})
function toggleHold(i: number, si: number) {
  const a = state.active!
  if (a.hold && a.hold.item === i && a.hold.set === si) {
    const s = a.items[i]!.sets[si]!
    s.reps = String(holdSeconds.value)
    a.hold = null
    s.done = true
    navigator.vibrate?.(15)
    afterSetDone(i, a.items[i]!)
  } else {
    stopRest()
    a.hold = { item: i, set: si, startedAt: Date.now() }
  }
}

function setDone(i: number) {
  return state.active!.items[i]!.sets.filter((s) => s.done).length
}

async function finish() {
  const a = state.active
  if (!a) return
  if (progress.value.done < progress.value.total && confirm.value !== 'finish') {
    confirm.value = 'finish'
    return
  }
  confirm.value = null
  saving.value = true
  const doneSets = a.items.flatMap((it) =>
    it.sets.filter((s) => s.done).map((s) => ({ weight: Number(s.weight) || null, reps: Number(s.reps) || null })),
  )
  const info = {
    name: workout.value?.name ?? 'Workout',
    ms: Date.now() - +new Date(a.startedAt),
    sets: doneSets.length,
    volume: volume(doneSets.map((s) => ({ ...s, exercise: '', setIndex: 0, seconds: null }))),
  }
  // Show the summary immediately; the save result fills in when it lands.
  summary.value = { ...info, synced: null }
  const synced = await finishWorkout()
  saving.value = false
  summary.value = { ...info, synced }
}

function discard() {
  if (confirm.value !== 'discard') {
    confirm.value = 'discard'
    return
  }
  discardWorkout()
  void router.replace('/')
}
</script>

<template>
  <!-- Finished -->
  <main v-if="summary" class="summary">
    <div class="done-badge"><Icon name="trophy" :size="34" /></div>
    <h1>Workout complete</h1>
    <p class="muted">{{ summary.name }} · nice work.</p>
    <div class="done-stats">
      <div><strong class="num">{{ formatDuration(summary.ms) }}</strong><span>Duration</span></div>
      <div><strong class="num">{{ summary.sets }}</strong><span>Sets</span></div>
      <div><strong class="num">{{ Math.round(summary.volume).toLocaleString() }}</strong><span>kg volume</span></div>
    </div>
    <p v-if="summary.synced === null" class="offline">Saving…</p>
    <p v-else-if="!summary.synced" class="offline">
      <Icon name="cloudOff" :size="18" /> Saved on this device. It will sync when you're back online.
    </p>
    <RouterLink to="/" class="btn btn-primary btn-block">Done</RouterLink>
    <RouterLink to="/history" class="btn btn-ghost btn-block">View history</RouterLink>
  </main>

  <main v-else-if="state.active && workout" class="session">
    <header class="bar">
      <button class="icon-btn" aria-label="Back" @click="router.push('/')"><Icon name="chevronLeft" /></button>
      <div class="bar-title">
        <strong>{{ workout.name }}</strong>
        <span class="muted num">{{ formatClock(elapsed / 1000) }} · {{ progress.done }}/{{ progress.total }} sets</span>
      </div>
      <button class="btn btn-primary finish" :disabled="saving || progress.done === 0" @click="finish">
        {{ saving ? 'Saving…' : 'Finish' }}
      </button>
      <div class="progress" :style="{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }" />
    </header>

    <div class="content">
      <div v-if="workout.note" class="note"><Icon name="info" :size="18" /> {{ workout.note }}</div>

      <section
        v-for="(item, i) in state.active.items"
        :id="`item-${i}`"
        :key="i"
        class="item card"
        :class="{ open: open === i, complete: setDone(i) === item.sets.length }"
      >
        <button class="item-head" :aria-expanded="open === i" @click="open = open === i ? null : i">
          <span class="ring" :style="{ '--p': setDone(i) / item.sets.length }">
            <Icon v-if="setDone(i) === item.sets.length" name="check" :size="16" />
            <span v-else class="num">{{ i + 1 }}</span>
          </span>
          <span class="item-title">
            <strong>{{ EXERCISES[item.exercise]!.name }}</strong>
            <span class="muted small num">{{ targetLabel(plan(i)) }} · {{ setDone(i) }}/{{ item.sets.length }} done</span>
          </span>
          <Icon name="chevronDown" class="chev" />
        </button>

        <div v-if="open === i" class="item-body">
          <div class="demo">
            <ExerciseAnimation :exercise="item.exercise" :paused="!!state.active.hold" />
          </div>

          <div class="meta">
            <span class="muted small">{{ EXERCISES[item.exercise]!.muscles }}</span>
            <button class="link small" @click="showCues[i] = !showCues[i]">{{ showCues[i] ? 'Hide' : 'Form' }} tips</button>
          </div>
          <ul v-if="showCues[i]" class="cues">
            <li v-for="c in EXERCISES[item.exercise]!.cues" :key="c">{{ c }}</li>
          </ul>

          <p v-if="plan(i).note" class="note small-note"><Icon name="info" :size="16" /> {{ plan(i).note }}</p>

          <button
            v-if="plan(i).alternative"
            class="swap"
            @click="swapExercise(i, item.exercise === plan(i).exercise ? plan(i).alternative! : plan(i).exercise)"
          >
            <Icon name="swap" :size="16" />
            Switch to
            {{ EXERCISES[item.exercise === plan(i).exercise ? plan(i).alternative! : plan(i).exercise]!.name.toLowerCase() }}
          </button>

          <p v-if="lastPerformance(item.exercise)" class="last small num">
            Last time: {{ lastPerformance(item.exercise)!.sets.map(formatSet).join(' · ') }}
          </p>
          <p v-if="hint(i)" class="hint small"><Icon name="bolt" :size="16" /> {{ hint(i) }}</p>

          <div class="sets">
            <div class="sets-head">
              <span>Set</span>
              <span>{{ EXERCISES[item.exercise]!.weighted ? 'kg' : '+kg' }}</span>
              <span>{{ plan(i).measure === 'seconds' ? 'Seconds' : plan(i).perSide ? 'Reps/leg' : 'Reps' }}</span>
              <span />
            </div>
            <div v-for="(s, si) in item.sets" :key="si" class="set" :class="{ done: s.done }">
              <span class="set-n num">{{ si + 1 }}</span>
              <div class="cell">
                <button class="mini" tabindex="-1" aria-label="Less weight" @click="step(s, 'weight', -EXERCISES[item.exercise]!.increment || -1)">
                  <Icon name="minus" :size="14" />
                </button>
                <input
                  v-model="s.weight"
                  class="num-input num"
                  inputmode="decimal"
                  :placeholder="EXERCISES[item.exercise]!.weighted ? '0' : '—'"
                  :aria-label="`Set ${si + 1} weight in kilograms`"
                  @focus="($event.target as HTMLInputElement).select()"
                />
                <button class="mini" tabindex="-1" aria-label="More weight" @click="step(s, 'weight', EXERCISES[item.exercise]!.increment || 1)">
                  <Icon name="plus" :size="14" />
                </button>
              </div>
              <div class="cell">
                <template v-if="plan(i).measure === 'seconds'">
                  <button
                    class="hold"
                    :class="{ running: state.active.hold?.item === i && state.active.hold?.set === si }"
                    :disabled="s.done"
                    @click="toggleHold(i, si)"
                  >
                    <template v-if="state.active.hold?.item === i && state.active.hold?.set === si">
                      <span class="num">{{ holdSeconds }}s</span> Stop
                    </template>
                    <template v-else-if="s.done"><span class="num">{{ s.reps }}s</span></template>
                    <template v-else><Icon name="timer" :size="16" /> Hold</template>
                  </button>
                </template>
                <template v-else>
                  <button class="mini" tabindex="-1" aria-label="Fewer reps" @click="step(s, 'reps', -1)">
                    <Icon name="minus" :size="14" />
                  </button>
                  <input
                    v-model="s.reps"
                    class="num-input num"
                    inputmode="numeric"
                    :placeholder="placeholderReps(i, si)"
                    :aria-label="`Set ${si + 1} reps`"
                    @focus="($event.target as HTMLInputElement).select()"
                  />
                  <button class="mini" tabindex="-1" aria-label="More reps" @click="s.reps === '' ? (s.reps = placeholderReps(i, si)) : step(s, 'reps', 1)">
                    <Icon name="plus" :size="14" />
                  </button>
                </template>
              </div>
              <button
                class="check"
                :class="{ on: s.done }"
                :aria-label="s.done ? `Undo set ${si + 1}` : `Complete set ${si + 1}`"
                :disabled="plan(i).measure === 'seconds' && !s.done && s.reps === ''"
                @click="toggleSet(i, si)"
              >
                <Icon name="check" :size="20" />
              </button>
            </div>
            <div class="set-tools">
              <button class="link small" @click="addSet(i)"><Icon name="plus" :size="14" /> Add set</button>
              <button v-if="item.sets.length > 1 && !item.sets[item.sets.length - 1]!.done" class="link small dim" @click="removeSet(i)">
                Remove last
              </button>
            </div>
          </div>
        </div>
      </section>

      <button class="btn btn-ghost btn-block discard" @click="discard">
        <Icon name="trash" :size="18" /> Discard workout
      </button>
    </div>

    <!-- Rest timer -->
    <Transition name="slide">
      <div v-if="state.active.restEndsAt && restLeft > 0" class="rest" role="timer" aria-live="off">
        <div class="rest-ring" :style="{ '--p': restLeft / state.active.restTotal }">
          <span class="num">{{ formatClock(restLeft) }}</span>
        </div>
        <div class="rest-text">
          <strong>Rest</strong>
          <span class="muted small">Next set when the timer ends</span>
        </div>
        <button class="rest-btn num" aria-label="15 seconds less" @click="adjustRest(-15)">−15</button>
        <button class="rest-btn num" aria-label="15 seconds more" @click="adjustRest(15)">+15</button>
        <button class="rest-btn skip" @click="stopRest">Skip</button>
      </div>
    </Transition>

    <!-- Confirm sheets -->
    <Transition name="fade">
      <div v-if="confirm" class="scrim" @click.self="confirm = null">
        <div class="sheet card">
          <template v-if="confirm === 'finish'">
            <h2>Finish workout?</h2>
            <p class="muted">
              {{ progress.total - progress.done }} set{{ progress.total - progress.done === 1 ? '' : 's' }} not completed.
              Only completed sets are saved.
            </p>
            <button class="btn btn-primary btn-block" @click="finish">Finish and save</button>
          </template>
          <template v-else>
            <h2>Discard workout?</h2>
            <p class="muted">All sets logged in this workout will be lost.</p>
            <button class="btn btn-danger btn-block" @click="discard">Discard</button>
          </template>
          <button class="btn btn-ghost btn-block" @click="confirm = null">Cancel</button>
        </div>
      </div>
    </Transition>
  </main>
</template>

<style scoped>
.session {
  min-height: 100dvh;
}
.bar {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: calc(10px + var(--safe-t)) 12px 10px;
  background: rgba(13, 15, 19, 0.88);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--line);
}
.progress {
  position: absolute;
  left: 0;
  bottom: -1px;
  height: 2px;
  background: var(--accent);
  transition: width 0.3s ease;
}
.icon-btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  color: var(--text-2);
}
.bar-title {
  flex: 1;
  display: grid;
  line-height: 1.25;
  min-width: 0;
}
.bar-title .muted {
  font-size: 0.8125rem;
}
.finish {
  min-height: 40px;
  padding: 0 16px;
  border-radius: 12px;
}
.content {
  max-width: 640px;
  margin: 0 auto;
  padding: 14px 12px calc(120px + var(--safe-b));
  display: grid;
  gap: 10px;
}
.note {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--accent-soft);
  font-size: 0.875rem;
}
.note svg {
  flex: none;
  color: var(--accent);
  margin-top: 1px;
}
.small-note {
  margin: 0 0 10px;
}
.small {
  font-size: 0.8125rem;
}
.item {
  scroll-margin-top: calc(76px + var(--safe-t));
  transition: border-color 0.2s ease;
}
.item.open {
  border-color: var(--line-strong);
}
.item-head {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 14px;
  text-align: left;
  min-height: 64px;
}
.item-title {
  flex: 1;
  display: grid;
  gap: 1px;
  min-width: 0;
}
.chev {
  color: var(--text-3);
  transition: transform 0.2s ease;
}
.item.open .chev {
  transform: rotate(180deg);
}
.item.complete:not(.open) .item-title strong {
  color: var(--text-2);
}
.ring {
  --p: 0;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 50%;
  font-size: 0.8125rem;
  font-weight: 700;
  background:
    radial-gradient(closest-side, var(--surface) 78%, transparent 80% 100%),
    conic-gradient(var(--accent) calc(var(--p) * 100%), var(--surface-3) 0);
}
.item.complete .ring {
  background: var(--accent);
  color: var(--accent-ink);
}
.item-body {
  padding: 0 14px 14px;
}
.demo {
  background: var(--surface-2);
  border-radius: 14px;
  padding: 6px 30px 0;
  margin-bottom: 10px;
}
.demo :deep(svg) {
  max-width: 320px;
  margin: 0 auto;
}
.meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--accent);
  font-weight: 600;
  padding: 6px 0;
}
.link.dim {
  color: var(--text-3);
}
.cues {
  margin: 0 0 10px;
  padding: 10px 12px 10px 28px;
  background: var(--surface-2);
  border-radius: 12px;
  font-size: 0.875rem;
  color: var(--text-2);
  display: grid;
  gap: 4px;
}
.swap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid var(--line-strong);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-2);
}
.last {
  color: var(--text-2);
  margin-bottom: 6px;
}
.hint {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  color: var(--accent);
  margin-bottom: 8px;
}
.hint svg {
  flex: none;
  margin-top: 1px;
}
.sets {
  display: grid;
  gap: 6px;
  margin-top: 6px;
}
.sets-head,
.set {
  display: grid;
  grid-template-columns: 28px 1fr 1fr 48px;
  gap: 8px;
  align-items: center;
}
.sets-head {
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-3);
  text-align: center;
}
.set {
  padding: 4px 0;
  border-radius: 12px;
  transition: background 0.15s ease;
}
.set.done {
  background: var(--accent-soft);
}
.set-n {
  text-align: center;
  font-weight: 700;
  color: var(--text-2);
}
.cell {
  display: flex;
  align-items: center;
  background: var(--surface-2);
  border: 1px solid var(--line-strong);
  border-radius: 12px;
  height: 46px;
  overflow: hidden;
}
.set.done .cell {
  border-color: transparent;
  background: transparent;
}
.mini {
  display: grid;
  place-items: center;
  width: 30px;
  height: 100%;
  flex: none;
  color: var(--text-3);
}
.set.done .mini {
  visibility: hidden;
}
.num-input {
  width: 100%;
  min-width: 0;
  height: 100%;
  border: 0;
  background: transparent;
  text-align: center;
  font-size: 1.0625rem;
  font-weight: 650;
}
.num-input:focus {
  outline: none;
}
.num-input::placeholder {
  color: var(--text-3);
  font-weight: 500;
}
.hold {
  width: 100%;
  height: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-weight: 650;
  font-size: 0.9375rem;
  color: var(--text-2);
}
.hold.running {
  background: var(--accent);
  color: var(--accent-ink);
}
.hold:disabled {
  color: var(--text);
}
.check {
  display: grid;
  place-items: center;
  width: 48px;
  height: 46px;
  border-radius: 12px;
  background: var(--surface-3);
  color: var(--text-3);
  transition:
    background 0.15s ease,
    transform 0.1s ease;
}
.check:active {
  transform: scale(0.94);
}
.check.on {
  background: var(--accent);
  color: var(--accent-ink);
}
.check:disabled {
  opacity: 0.4;
}
.set-tools {
  display: flex;
  justify-content: space-between;
  padding: 2px 4px 0;
}
.discard {
  margin-top: 10px;
  color: var(--text-3);
}

/* rest timer */
.rest {
  position: fixed;
  left: 10px;
  right: 10px;
  bottom: calc(10px + var(--safe-b));
  z-index: 30;
  max-width: 560px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 10px 10px 12px;
  border-radius: 20px;
  background: rgba(28, 32, 40, 0.94);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--line-strong);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.55);
}
.rest-ring {
  --p: 1;
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  flex: none;
  border-radius: 50%;
  font-weight: 750;
  font-size: 0.9375rem;
  background:
    radial-gradient(closest-side, #1c2028 82%, transparent 84% 100%),
    conic-gradient(var(--accent) calc(var(--p) * 100%), var(--surface-3) 0);
}
.rest-text {
  flex: 1;
  display: grid;
  line-height: 1.25;
  min-width: 0;
}
.rest-btn {
  height: 42px;
  min-width: 46px;
  padding: 0 8px;
  border-radius: 12px;
  background: var(--surface-3);
  font-weight: 650;
  font-size: 0.875rem;
}
.rest-btn.skip {
  background: var(--accent);
  color: var(--accent-ink);
}
@media (max-width: 360px) {
  .rest-text .muted {
    display: none;
  }
}

/* sheets */
.scrim {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(0, 0, 0, 0.6);
  padding: 12px 12px calc(12px + var(--safe-b));
}
.sheet {
  width: 100%;
  max-width: 480px;
  padding: 20px;
  display: grid;
  gap: 10px;
}
.sheet p {
  margin-bottom: 6px;
}

/* summary */
.summary {
  min-height: 100dvh;
  max-width: 440px;
  margin: 0 auto;
  padding: calc(48px + var(--safe-t)) 20px calc(24px + var(--safe-b));
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
}
.done-badge {
  display: grid;
  place-items: center;
  width: 84px;
  height: 84px;
  border-radius: 28px;
  background: var(--accent);
  color: var(--accent-ink);
  margin-bottom: 10px;
  animation: pop 0.5s cubic-bezier(0.2, 1.4, 0.4, 1);
}
@keyframes pop {
  from {
    transform: scale(0.4);
    opacity: 0;
  }
}
.done-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  width: 100%;
  margin: 18px 0;
}
.done-stats div {
  display: grid;
  gap: 2px;
  padding: 14px 6px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px;
}
.done-stats strong {
  font-size: 1.25rem;
}
.done-stats span {
  font-size: 0.75rem;
  color: var(--text-3);
}
.offline {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 0.875rem;
  color: var(--text-2);
  margin-bottom: 8px;
}

.slide-enter-active,
.slide-leave-active {
  transition:
    transform 0.25s ease,
    opacity 0.25s ease;
}
.slide-enter-from,
.slide-leave-to {
  transform: translateY(120%);
  opacity: 0;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
