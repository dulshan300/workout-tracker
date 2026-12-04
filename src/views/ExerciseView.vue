<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import ExerciseAnimation from '../components/ExerciseAnimation.vue'
import LineChart from '../components/LineChart.vue'
import { EXERCISES, WORKOUTS, targetLabel } from '../data/plan'
import { exerciseSeries, seriesUnit } from '../stores/history'
import { formatDate, formatSet, formatWeight } from '../lib/format'

const props = defineProps<{ exerciseKey: string }>()
const router = useRouter()
const ex = computed(() => EXERCISES[props.exerciseKey])

const usedIn = computed(() =>
  WORKOUTS.flatMap((w) =>
    w.items
      .filter((i) => i.exercise === props.exerciseKey || i.alternative === props.exerciseKey)
      .map((i) => ({ w, item: i })),
  ),
)
const note = computed(() => usedIn.value.find((u) => u.item.note)?.item.note)

const series = computed(() => exerciseSeries(props.exerciseKey))
const unit = computed(() => seriesUnit(props.exerciseKey))
const metricLabel = computed(() =>
  unit.value === 'kg' ? 'Heaviest set (kg)' : unit.value === 's' ? 'Longest hold (seconds)' : 'Most reps in a set',
)
const points = computed(() =>
  series.value.map((p) => ({
    date: formatDate(p.date, { day: 'numeric', month: 'short' }),
    value: p.top,
    detail: formatSet(p.topSet) + (unit.value === 'kg' ? ' kg' : ''),
  })),
)
const best = computed(() => (series.value.length ? Math.max(...series.value.map((p) => p.top)) : null))
</script>

<template>
  <main v-if="ex" class="page">
    <header class="head">
      <button class="back" aria-label="Back" @click="router.back()"><Icon name="chevronLeft" /></button>
      <div>
        <p class="eyebrow">{{ ex.muscles }}</p>
        <h1>{{ ex.name }}</h1>
      </div>
    </header>

    <div class="demo card"><ExerciseAnimation :exercise="ex.key" /></div>

    <div v-if="note" class="note"><Icon name="info" :size="18" /> {{ note }}</div>

    <section class="card block">
      <h2>How to do it</h2>
      <ol class="cues">
        <li v-for="c in ex.cues" :key="c">{{ c }}</li>
      </ol>
      <div class="tags">
        <span v-for="u in usedIn" :key="u.w.key" class="tag num">
          <b>{{ u.w.letter }}</b> {{ targetLabel(u.item) }}
        </span>
      </div>
    </section>

    <section v-if="series.length" class="card block">
      <div class="chart-head">
        <h2>{{ metricLabel }}</h2>
        <span class="best num"><Icon name="trophy" :size="15" /> {{ formatWeight(best) }} {{ unit }}</span>
      </div>
      <LineChart v-if="points.length > 1" :points="points" />
      <p v-else class="muted small">Log this exercise again to see a trend line.</p>
    </section>

    <section v-if="series.length" class="card block">
      <h2>History</h2>
      <table class="table">
        <thead>
          <tr><th>Date</th><th>Sets</th></tr>
        </thead>
        <tbody>
          <tr v-for="p in [...series].reverse()" :key="p.date">
            <td class="date">{{ formatDate(p.date) }}</td>
            <td class="num">{{ p.sets.map(formatSet).join(' · ') }}</td>
          </tr>
        </tbody>
      </table>
    </section>
    <p v-else class="muted small center">You haven't logged this exercise yet.</p>
  </main>
</template>

<style scoped>
.page {
  display: grid;
  gap: 14px;
}
.head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.head h1 {
  font-size: 1.45rem;
}
.back {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  margin-left: -8px;
  border-radius: 12px;
  color: var(--text-2);
  flex: none;
}
.demo {
  padding: 16px 28px 6px;
}
.demo :deep(svg) {
  max-width: 420px;
  margin: 0 auto;
}
.note {
  display: flex;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--accent-soft);
  font-size: 0.9375rem;
}
.note svg {
  flex: none;
  color: var(--accent);
  margin-top: 2px;
}
.block {
  padding: 16px;
  display: grid;
  gap: 12px;
}
.cues {
  margin: 0;
  padding-left: 20px;
  display: grid;
  gap: 6px;
  color: var(--text-2);
}
.cues li::marker {
  color: var(--accent);
  font-weight: 700;
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.tag {
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--surface-2);
  border: 1px solid var(--line-strong);
  font-size: 0.8125rem;
  color: var(--text-2);
}
.tag b {
  color: var(--accent);
  margin-right: 2px;
}
.chart-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 18px;
}
.chart-head h2 {
  font-size: 1rem;
}
.best {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-weight: 700;
  font-size: 0.875rem;
}
.best svg {
  color: var(--accent);
}
.small {
  font-size: 0.875rem;
}
.center {
  text-align: center;
}
.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}
.table th {
  text-align: left;
  font-size: 0.6875rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-3);
  padding: 0 0 8px;
}
.table td {
  padding: 10px 0;
  border-top: 1px solid var(--line);
  vertical-align: top;
}
.table .date {
  color: var(--text-2);
  white-space: nowrap;
  padding-right: 14px;
}
</style>
