<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import ExerciseAnimation from '../components/ExerciseAnimation.vue'
import { WORKOUTS, workoutByKey } from '../data/plan'
import { auth } from '../stores/auth'
import { allSessions, history, nextWorkoutKey } from '../stores/history'
import { state, startWorkout } from '../stores/active'
import { formatDuration, relativeDay } from '../lib/format'

const router = useRouter()
const next = computed(() => workoutByKey(nextWorkoutKey.value)!)
const firstName = computed(() => auth.user?.name?.split(' ')[0])

const greeting = computed(() => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
})

const stats = computed(() => {
  const sessions = allSessions.value
  const weekStart = new Date()
  weekStart.setHours(0, 0, 0, 0)
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7)) // Monday
  const thisWeek = sessions.filter((s) => new Date(s.startedAt) >= weekStart).length

  // Consecutive weeks (ending this or last week) with at least one workout.
  const weekKey = (d: Date) => {
    const x = new Date(d)
    x.setHours(0, 0, 0, 0)
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
    return x.getTime()
  }
  const weeks = new Set(sessions.map((s) => weekKey(new Date(s.startedAt))))
  let streak = 0
  let cursor = weekKey(new Date())
  if (!weeks.has(cursor)) cursor -= 7 * 86400000
  while (weeks.has(cursor)) {
    streak++
    cursor -= 7 * 86400000
  }
  return { thisWeek, total: sessions.length, streak }
})

const lastByWorkout = computed(() => {
  const map: Record<string, string> = {}
  for (const s of allSessions.value) map[s.workout] ??= s.startedAt
  return map
})

const recent = computed(() => allSessions.value[0])

function begin(key: string) {
  if (state.active) {
    void router.push('/session')
    return
  }
  startWorkout(key)
  void router.push('/session')
}
</script>

<template>
  <main class="page">
    <header class="top">
      <div>
        <p class="eyebrow">{{ greeting }}</p>
        <h1>{{ firstName ? `Ready, ${firstName}?` : 'Ready to train?' }}</h1>
      </div>
    </header>

    <section class="next card">
      <div class="next-anim">
        <ExerciseAnimation :exercise="next.items[0]!.exercise" />
      </div>
      <div class="next-body">
        <p class="eyebrow accent">Up next</p>
        <h2 class="next-title">
          <span class="letter">{{ next.letter }}</span>
          {{ next.focus }}
        </h2>
        <p class="muted small">{{ next.items.length }} exercises · {{ next.items.reduce((n, i) => n + i.sets, 0) }} sets</p>
        <div class="next-actions">
          <button class="btn btn-primary" @click="begin(next.key)">
            <Icon name="play" :size="18" />
            {{ state.active ? 'Resume workout' : 'Start workout' }}
          </button>
          <RouterLink :to="`/workout/${next.key}`" class="btn btn-secondary">Preview</RouterLink>
        </div>
      </div>
    </section>

    <section class="stats">
      <div class="stat card">
        <span class="stat-num num">{{ stats.thisWeek }}</span>
        <span class="stat-label">This week</span>
      </div>
      <div class="stat card">
        <span class="stat-num num">{{ stats.streak }}</span>
        <span class="stat-label">Week streak</span>
      </div>
      <div class="stat card">
        <span class="stat-num num">{{ stats.total }}</span>
        <span class="stat-label">Workouts</span>
      </div>
    </section>

    <section>
      <div class="section-head">
        <h2>Your plan</h2>
        <span class="muted small">A → B → C rotation</span>
      </div>
      <div class="plan">
        <RouterLink v-for="w in WORKOUTS" :key="w.key" :to="`/workout/${w.key}`" class="plan-item card">
          <span class="letter lg" :class="{ hot: w.key === next.key }">{{ w.letter }}</span>
          <span class="plan-text">
            <strong>{{ w.focus }}</strong>
            <span class="muted small">
              {{ w.items.length }} exercises ·
              {{ lastByWorkout[w.key] ? `Last: ${relativeDay(lastByWorkout[w.key]!)}` : 'Not done yet' }}
            </span>
          </span>
          <Icon name="chevronRight" class="chev" />
        </RouterLink>
      </div>
    </section>

    <section v-if="recent">
      <div class="section-head">
        <h2>Last workout</h2>
        <RouterLink to="/history" class="link small">See all</RouterLink>
      </div>
      <RouterLink to="/history" class="recent card">
        <span class="letter">{{ workoutByKey(recent.workout)?.letter }}</span>
        <span class="plan-text">
          <strong>{{ relativeDay(recent.startedAt) }}</strong>
          <span class="muted small">
            {{ recent.sets.length }} sets ·
            {{ formatDuration(+new Date(recent.finishedAt) - +new Date(recent.startedAt)) }}
            <template v-if="recent.pending"> · waiting to sync</template>
          </span>
        </span>
        <Icon v-if="recent.pending" name="cloudOff" class="muted" />
      </RouterLink>
    </section>
    <p v-else-if="history.loading && !history.loaded" class="muted small center">Loading your history…</p>
  </main>
</template>

<style scoped>
.page {
  display: grid;
  gap: 22px;
}
.top h1 {
  margin-top: 2px;
}
.accent {
  color: var(--accent);
}
.small {
  font-size: 0.875rem;
}
.center {
  text-align: center;
}
.next {
  overflow: hidden;
  background:
    radial-gradient(120% 80% at 100% 0%, rgba(197, 241, 53, 0.1), transparent 60%),
    var(--surface);
}
.next-anim {
  padding: 10px 24px 0;
  max-width: 340px;
  margin: 0 auto;
}
.next-body {
  padding: 4px 18px 18px;
  display: grid;
  gap: 6px;
}
.next-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 1.3rem;
}
.next-actions {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
  margin-top: 10px;
}
.letter {
  display: inline-grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 9px;
  background: var(--accent);
  color: var(--accent-ink);
  font-weight: 800;
  font-size: 0.95rem;
}
.letter.lg {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  font-size: 1.15rem;
  background: var(--surface-3);
  color: var(--text);
}
.letter.lg.hot {
  background: var(--accent);
  color: var(--accent-ink);
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.stat {
  display: grid;
  gap: 2px;
  padding: 14px;
}
.stat-num {
  font-size: 1.6rem;
  font-weight: 750;
  letter-spacing: -0.02em;
}
.stat-label {
  font-size: 0.75rem;
  color: var(--text-3);
  font-weight: 600;
}
.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 10px;
}
.link {
  color: var(--accent);
  font-weight: 600;
}
.plan {
  display: grid;
  gap: 8px;
}
.plan-item,
.recent {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 14px;
  min-height: 68px;
  transition: background 0.15s ease;
}
.plan-item:active,
.recent:active {
  background: var(--surface-2);
}
.plan-text {
  flex: 1;
  display: grid;
  gap: 2px;
  min-width: 0;
}
.chev {
  color: var(--text-3);
}
</style>
