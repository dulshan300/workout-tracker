<script setup lang="ts">
import { computed } from 'vue'
import Icon from '../components/Icon.vue'
import LineChart from '../components/LineChart.vue'
import { EXERCISES, WORKOUTS } from '../data/plan'
import { allSessions, exerciseSeries, history, seriesUnit } from '../stores/history'
import { formatDate, formatWeight, volume } from '../lib/format'

/** Exercises in plan order, each listed once. */
const order = [...new Set(WORKOUTS.flatMap((w) => w.items.flatMap((i) => [i.exercise, ...(i.alternative ? [i.alternative] : [])])))]

const rows = computed(() =>
  order.map((key) => {
    const series = exerciseSeries(key)
    const ex = EXERCISES[key]!
    const last = series[series.length - 1]
    const first = series[0]
    const unit = seriesUnit(key)
    return {
      key,
      ex,
      series,
      unit,
      best: series.length ? Math.max(...series.map((p) => p.top)) : null,
      change: last && first && series.length > 1 ? last.top - first.top : null,
      points: series.map((p) => ({ date: formatDate(p.date, { day: 'numeric', month: 'short' }), value: p.top, detail: '' })),
    }
  }),
)

const tracked = computed(() => rows.value.filter((r) => r.series.length))
const untracked = computed(() => rows.value.filter((r) => !r.series.length))

const totals = computed(() => {
  const sessions = allSessions.value
  const since = Date.now() - 30 * 86400000
  const recent = sessions.filter((s) => +new Date(s.startedAt) >= since)
  return {
    month: recent.length,
    sets: recent.reduce((n, s) => n + s.sets.length, 0),
    volume: recent.reduce((n, s) => n + volume(s.sets), 0),
  }
})
</script>

<template>
  <main class="page">
    <header>
      <p class="eyebrow">Last 30 days</p>
      <h1>Progress</h1>
    </header>

    <section class="stats">
      <div class="stat card"><span class="num">{{ totals.month }}</span><small>Workouts</small></div>
      <div class="stat card"><span class="num">{{ totals.sets }}</span><small>Sets</small></div>
      <div class="stat card">
        <span class="num">{{ totals.volume >= 10000 ? `${(totals.volume / 1000).toFixed(1)}t` : Math.round(totals.volume) }}</span>
        <small>{{ totals.volume >= 10000 ? 'Volume' : 'kg volume' }}</small>
      </div>
    </section>

    <section v-if="tracked.length" class="list">
      <h2>Exercises</h2>
      <RouterLink v-for="r in tracked" :key="r.key" :to="`/exercise/${r.key}`" class="row card">
        <div class="row-text">
          <strong>{{ r.ex.name }}</strong>
          <span class="muted small num">
            Best {{ formatWeight(r.best) }} {{ r.unit }} · {{ r.series.length }} session{{ r.series.length === 1 ? '' : 's' }}
          </span>
        </div>
        <div class="spark"><LineChart v-if="r.points.length > 1" :points="r.points" spark /></div>
        <span
          v-if="r.change !== null"
          class="delta num"
          :class="{ up: r.change > 0, down: r.change < 0 }"
        >
          {{ r.change > 0 ? '+' : r.change < 0 ? '−' : '±' }}{{ formatWeight(Math.abs(r.change)) }}
        </span>
        <Icon name="chevronRight" class="chev" :size="18" />
      </RouterLink>
    </section>

    <div v-else-if="!history.loading" class="empty card">
      <Icon name="chart" :size="28" />
      <h2>No data yet</h2>
      <p class="muted">Finish your first workout to see your strength trends here.</p>
      <RouterLink to="/" class="btn btn-primary">Start training</RouterLink>
    </div>

    <section v-if="tracked.length && untracked.length" class="list">
      <h2 class="muted-h">Not logged yet</h2>
      <RouterLink v-for="r in untracked" :key="r.key" :to="`/exercise/${r.key}`" class="row card dim">
        <div class="row-text">
          <strong>{{ r.ex.name }}</strong>
          <span class="muted small">{{ r.ex.muscles }}</span>
        </div>
        <Icon name="chevronRight" class="chev" :size="18" />
      </RouterLink>
    </section>
  </main>
</template>

<style scoped>
.page {
  display: grid;
  gap: 20px;
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.stat {
  display: grid;
  padding: 14px;
}
.stat span {
  font-size: 1.5rem;
  font-weight: 750;
  letter-spacing: -0.02em;
}
.stat small {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-3);
}
.list {
  display: grid;
  gap: 8px;
}
.list h2 {
  margin-bottom: 2px;
}
.muted-h {
  color: var(--text-2);
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 10px 12px 14px;
  min-height: 64px;
}
.row:active {
  background: var(--surface-2);
}
.row.dim strong {
  color: var(--text-2);
}
.row-text {
  flex: 1;
  display: grid;
  gap: 1px;
  min-width: 0;
}
.small {
  font-size: 0.8125rem;
}
.spark {
  width: 72px;
  flex: none;
}
.delta {
  min-width: 46px;
  text-align: right;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--text-3);
}
.delta.up {
  color: var(--success);
}
.delta.down {
  color: var(--danger);
}
.chev {
  color: var(--text-3);
  flex: none;
}
.empty {
  display: grid;
  justify-items: center;
  text-align: center;
  gap: 8px;
  padding: 32px 20px;
  color: var(--text-3);
}
.empty h2 {
  color: var(--text);
}
.empty .btn {
  margin-top: 8px;
}
</style>
