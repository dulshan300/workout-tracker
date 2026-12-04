<script setup lang="ts">
import { computed, ref } from 'vue'
import Icon from '../components/Icon.vue'
import { EXERCISES, workoutByKey } from '../data/plan'
import { allSessions, deleteSession, history, loadHistory } from '../stores/history'
import { formatDate, formatDuration, formatSet, volume } from '../lib/format'
import type { Session, SetLog } from '../types'

const open = ref<Session['id'] | null>(null)
const confirmDelete = ref<number | null>(null)
const deleting = ref(false)
const error = ref('')

const groups = computed(() => {
  const out: { month: string; sessions: Session[] }[] = []
  for (const s of allSessions.value) {
    const month = formatDate(s.startedAt, { month: 'long', year: 'numeric' })
    let g = out[out.length - 1]
    if (!g || g.month !== month) out.push((g = { month, sessions: [] }))
    g.sessions.push(s)
  }
  return out
})

function byExercise(sets: SetLog[]) {
  const map = new Map<string, SetLog[]>()
  for (const s of sets) map.set(s.exercise, [...(map.get(s.exercise) ?? []), s])
  return [...map.entries()].map(([key, list]) => ({ name: EXERCISES[key]?.name ?? key, sets: list }))
}

async function remove(id: number) {
  deleting.value = true
  error.value = ''
  try {
    await deleteSession(id)
    confirmDelete.value = null
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <main class="page">
    <header class="head">
      <div>
        <p class="eyebrow">{{ allSessions.length }} workouts logged</p>
        <h1>History</h1>
      </div>
      <button class="refresh" :disabled="history.loading" aria-label="Refresh" @click="loadHistory">
        <Icon name="history" :size="20" :class="{ spin: history.loading }" />
      </button>
    </header>

    <p v-if="history.error && !history.sessions.length" class="error">{{ history.error }}</p>

    <div v-if="!allSessions.length && !history.loading" class="empty card">
      <Icon name="history" :size="28" />
      <h2>No workouts yet</h2>
      <p class="muted">Your finished workouts will show up here.</p>
      <RouterLink to="/" class="btn btn-primary">Start training</RouterLink>
    </div>

    <section v-for="g in groups" :key="g.month" class="group">
      <h2 class="month">{{ g.month }}</h2>
      <article v-for="s in g.sessions" :key="s.id" class="session card" :class="{ open: open === s.id }">
        <button class="s-head" :aria-expanded="open === s.id" @click="open = open === s.id ? null : s.id">
          <span class="letter">{{ workoutByKey(s.workout)?.letter ?? '?' }}</span>
          <span class="s-text">
            <strong>{{ formatDate(s.startedAt) }}</strong>
            <span class="muted small num">
              {{ formatDuration(+new Date(s.finishedAt) - +new Date(s.startedAt)) }} ·
              {{ s.sets.length }} sets
              <template v-if="volume(s.sets)"> · {{ Math.round(volume(s.sets)).toLocaleString() }} kg</template>
            </span>
          </span>
          <span v-if="s.pending" class="pending"><Icon name="cloudOff" :size="14" /> Not synced</span>
          <Icon name="chevronDown" class="chev" />
        </button>
        <div v-if="open === s.id" class="s-body">
          <div v-for="e in byExercise(s.sets)" :key="e.name" class="ex">
            <span class="ex-name">{{ e.name }}</span>
            <span class="ex-sets num">{{ e.sets.map(formatSet).join(' · ') }}</span>
          </div>
          <p v-if="!s.sets.length" class="muted small">No sets were completed.</p>
          <template v-if="typeof s.id === 'number'">
            <div v-if="confirmDelete === s.id" class="confirm">
              <span class="small">Delete this workout?</span>
              <button class="btn btn-secondary sm" @click="confirmDelete = null">Cancel</button>
              <button class="btn btn-danger sm" :disabled="deleting" @click="remove(s.id)">Delete</button>
            </div>
            <button v-else class="del small" @click="confirmDelete = s.id as number">
              <Icon name="trash" :size="15" /> Delete workout
            </button>
          </template>
          <p v-if="error && confirmDelete === s.id" class="error small">{{ error }}</p>
        </div>
      </article>
    </section>
  </main>
</template>

<style scoped>
.page {
  display: grid;
  gap: 18px;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
}
.refresh {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  color: var(--text-2);
}
.spin {
  animation: spin 0.9s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(-360deg);
  }
}
.group {
  display: grid;
  gap: 8px;
}
.month {
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-3);
}
.session.open {
  border-color: var(--line-strong);
}
.s-head {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 14px;
  min-height: 64px;
  text-align: left;
}
.letter {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 11px;
  background: var(--surface-3);
  font-weight: 800;
}
.s-text {
  flex: 1;
  display: grid;
  gap: 1px;
  min-width: 0;
}
.small {
  font-size: 0.8125rem;
}
.pending {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-3);
}
.chev {
  color: var(--text-3);
  transition: transform 0.2s ease;
}
.session.open .chev {
  transform: rotate(180deg);
}
.s-body {
  padding: 0 14px 14px;
  display: grid;
  gap: 2px;
}
.ex {
  display: grid;
  gap: 1px;
  padding: 9px 0;
  border-top: 1px solid var(--line);
}
.ex-name {
  font-weight: 600;
  font-size: 0.9375rem;
}
.ex-sets {
  color: var(--text-2);
  font-size: 0.875rem;
}
.del {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  justify-self: start;
  margin-top: 8px;
  padding: 8px 0;
  color: var(--danger);
  font-weight: 600;
}
.confirm {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}
.confirm span {
  flex: 1;
}
.btn.sm {
  min-height: 38px;
  padding: 0 14px;
  border-radius: 10px;
  font-size: 0.875rem;
}
.error {
  color: var(--danger);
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
