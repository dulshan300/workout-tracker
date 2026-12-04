<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import ExerciseAnimation from '../components/ExerciseAnimation.vue'
import { EXERCISES, targetLabel, workoutByKey } from '../data/plan'
import { lastPerformance } from '../stores/history'
import { discardWorkout, startWorkout, state } from '../stores/active'
import { formatSet } from '../lib/format'

const props = defineProps<{ workoutKey: string }>()
const router = useRouter()
const workout = computed(() => workoutByKey(props.workoutKey))
const confirmReplace = ref(false)
const activeName = computed(() => (state.active ? workoutByKey(state.active.workout)?.name : ''))

function start() {
  if (state.active && state.active.workout !== props.workoutKey && !confirmReplace.value) {
    confirmReplace.value = true
    return
  }
  if (!state.active || state.active.workout !== props.workoutKey) {
    discardWorkout()
    startWorkout(props.workoutKey)
  }
  void router.push('/session')
}
</script>

<template>
  <main v-if="workout" class="page">
    <header class="head">
      <button class="back" aria-label="Back" @click="router.back()"><Icon name="chevronLeft" /></button>
      <span class="letter">{{ workout.letter }}</span>
      <div>
        <p class="eyebrow">{{ workout.name }}</p>
        <h1>{{ workout.focus }}</h1>
      </div>
    </header>

    <div v-if="workout.note" class="note">
      <Icon name="info" :size="20" />
      <p>{{ workout.note }}</p>
    </div>

    <ol class="list">
      <li v-for="(item, i) in workout.items" :key="item.exercise + i">
        <RouterLink :to="`/exercise/${item.exercise}`" class="ex card">
          <div class="thumb"><ExerciseAnimation :exercise="item.exercise" /></div>
          <div class="ex-body">
            <span class="ex-num">{{ i + 1 }}</span>
            <strong>{{ item.label ?? EXERCISES[item.exercise]!.name }}</strong>
            <span class="target num">{{ targetLabel(item) }}</span>
            <span class="muted tiny">{{ EXERCISES[item.exercise]!.muscles }}</span>
            <span v-if="lastPerformance(item.exercise)" class="last tiny num">
              Last: {{ lastPerformance(item.exercise)!.sets.map(formatSet).join(', ') }}
            </span>
          </div>
        </RouterLink>
      </li>
    </ol>

    <div class="cta">
      <div v-if="confirmReplace" class="confirm card">
        <p><strong>{{ activeName }}</strong> is still in progress. Start this one instead? Unsaved sets will be lost.</p>
        <div class="row">
          <button class="btn btn-secondary" @click="confirmReplace = false">Cancel</button>
          <button class="btn btn-danger" @click="start">Discard and start</button>
        </div>
      </div>
      <button v-else class="btn btn-primary btn-block" @click="start">
        <Icon name="play" :size="18" />
        {{ state.active?.workout === workout.key ? 'Resume workout' : `Start ${workout.name}` }}
      </button>
    </div>
  </main>
</template>

<style scoped>
.page {
  display: grid;
  gap: 18px;
  padding-bottom: calc(var(--nav-h) + 110px + var(--safe-b) + var(--dock-extra, 0px));
}
.head {
  display: flex;
  align-items: center;
  gap: 12px;
}
.back {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  margin-left: -8px;
  border-radius: 12px;
  color: var(--text-2);
}
.letter {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  flex: none;
  border-radius: 13px;
  background: var(--accent);
  color: var(--accent-ink);
  font-weight: 800;
  font-size: 1.25rem;
}
.head h1 {
  font-size: 1.4rem;
}
.note {
  display: flex;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 0.9375rem;
}
.note svg {
  flex: none;
  margin-top: 1px;
}
.note p {
  color: var(--text);
}
.list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 10px;
}
.ex {
  display: grid;
  grid-template-columns: 116px 1fr;
  gap: 12px;
  align-items: center;
  padding: 8px 14px 8px 8px;
  transition: background 0.15s ease;
}
.ex:active {
  background: var(--surface-2);
}
.thumb {
  background: var(--surface-2);
  border-radius: 12px;
  padding: 4px;
}
.ex-body {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.ex-num {
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--text-3);
}
.target {
  font-weight: 650;
  color: var(--accent);
  font-size: 0.9375rem;
}
.tiny {
  font-size: 0.8125rem;
}
.last {
  color: var(--text-2);
}
.cta {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(var(--nav-h) + 18px + var(--safe-b) + var(--dock-extra, 0px));
  padding: 0 16px;
  max-width: 600px;
  margin: 0 auto;
  z-index: 15;
}
.cta > .btn {
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
}
.confirm {
  padding: 14px;
  display: grid;
  gap: 12px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
}
.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
</style>
