<script setup lang="ts">
import { onBeforeUnmount, watchEffect } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Icon from './Icon.vue'
import { state, progress } from '../stores/active'
import { workoutByKey } from '../data/plan'

const route = useRoute()

// Pages pad for the extra "workout in progress" bar above the tabs.
watchEffect(() => document.documentElement.style.setProperty('--dock-extra', state.active ? '64px' : '0px'))
onBeforeUnmount(() => document.documentElement.style.setProperty('--dock-extra', '0px'))
const tabs = [
  { to: '/', label: 'Train', icon: 'home', match: ['home', 'workout'] },
  { to: '/history', label: 'History', icon: 'history', match: ['history'] },
  { to: '/progress', label: 'Progress', icon: 'chart', match: ['progress', 'exercise'] },
  { to: '/account', label: 'Account', icon: 'user', match: ['account'] },
] as const
</script>

<template>
  <div class="dock">
    <RouterLink v-if="state.active" to="/session" class="resume">
      <span class="pulse" />
      <span class="resume-text">
        <strong>{{ workoutByKey(state.active.workout)?.name }} in progress</strong>
        <span class="num">{{ progress.done }}/{{ progress.total }} sets</span>
      </span>
      <Icon name="chevronRight" />
    </RouterLink>
    <nav class="nav" aria-label="Main">
      <RouterLink
        v-for="t in tabs"
        :key="t.to"
        :to="t.to"
        class="tab"
        :class="{ on: (t.match as readonly string[]).includes(String(route.name)) }"
      >
        <Icon :name="t.icon" />
        <span>{{ t.label }}</span>
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.dock {
  position: fixed;
  inset: auto 0 0 0;
  z-index: 20;
  padding: 0 10px calc(8px + var(--safe-b));
  pointer-events: none;
}
.nav,
.resume {
  pointer-events: auto;
  max-width: 560px;
  margin: 0 auto;
}
.nav {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  height: var(--nav-h);
  background: rgba(21, 24, 30, 0.86);
  backdrop-filter: blur(16px) saturate(1.4);
  -webkit-backdrop-filter: blur(16px) saturate(1.4);
  border: 1px solid var(--line);
  border-radius: 22px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
}
.tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--text-3);
  transition: color 0.15s ease;
}
.tab.on {
  color: var(--accent);
}
.resume {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
  padding: 10px 14px;
  border-radius: 16px;
  background: var(--accent);
  color: var(--accent-ink);
  box-shadow: 0 8px 24px rgba(197, 241, 53, 0.18);
}
.resume-text {
  flex: 1;
  display: grid;
  font-size: 0.8125rem;
  line-height: 1.25;
}
.resume-text strong {
  font-size: 0.9375rem;
}
.pulse {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--accent-ink);
  animation: pulse 1.6s ease-in-out infinite;
}
@keyframes pulse {
  50% {
    opacity: 0.25;
  }
}
</style>
