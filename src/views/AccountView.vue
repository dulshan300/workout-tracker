<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import { auth, logout } from '../stores/auth'
import { history, syncPending, loadHistory } from '../stores/history'
import { state } from '../stores/active'

const router = useRouter()
const confirmLogout = ref(false)
const syncing = ref(false)

interface InstallPrompt extends Event {
  prompt: () => Promise<void>
}
const installEvent = ref<InstallPrompt | null>(null)
const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent)

function onPrompt(e: Event) {
  e.preventDefault()
  installEvent.value = e as InstallPrompt
}
onMounted(() => window.addEventListener('beforeinstallprompt', onPrompt))
onBeforeUnmount(() => window.removeEventListener('beforeinstallprompt', onPrompt))

async function install() {
  await installEvent.value?.prompt()
  installEvent.value = null
}

const initials = computed(() => {
  const src = auth.user?.name || auth.user?.email || '?'
  return src
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
})

async function sync() {
  syncing.value = true
  if (await syncPending()) await loadHistory()
  syncing.value = false
}

async function signOut() {
  if (history.pending.length && !confirmLogout.value) {
    confirmLogout.value = true
    return
  }
  await logout()
  await router.replace('/login')
}
</script>

<template>
  <main class="page">
    <header>
      <h1>Account</h1>
    </header>

    <section class="profile card">
      <span class="avatar">{{ initials }}</span>
      <div class="who">
        <strong>{{ auth.user?.name || 'Athlete' }}</strong>
        <span class="muted small">{{ auth.user?.email }}</span>
      </div>
    </section>

    <section class="card group">
      <div class="row">
        <div class="row-text">
          <strong>Default rest time</strong>
          <span class="muted small">Starts after each completed set</span>
        </div>
        <div class="stepper">
          <button aria-label="Shorter rest" @click="state.restSeconds = Math.max(30, state.restSeconds - 15)">
            <Icon name="minus" :size="16" />
          </button>
          <span class="num">{{ Math.floor(state.restSeconds / 60) }}:{{ String(state.restSeconds % 60).padStart(2, '0') }}</span>
          <button aria-label="Longer rest" @click="state.restSeconds = Math.min(300, state.restSeconds + 15)">
            <Icon name="plus" :size="16" />
          </button>
        </div>
      </div>

      <div class="row">
        <div class="row-text">
          <strong>Sync</strong>
          <span class="muted small">
            {{ history.pending.length ? `${history.pending.length} workout(s) waiting to upload` : 'Everything is saved' }}
          </span>
        </div>
        <button v-if="history.pending.length" class="btn btn-secondary sm" :disabled="syncing" @click="sync">
          {{ syncing ? 'Syncing…' : 'Sync now' }}
        </button>
        <Icon v-else name="check" class="ok" />
      </div>

      <div v-if="!standalone" class="row">
        <div class="row-text">
          <strong>Install app</strong>
          <span class="muted small">
            <template v-if="installEvent">Add to your home screen for full-screen, offline use.</template>
            <template v-else-if="isIOS">In Safari, tap Share → Add to Home Screen.</template>
            <template v-else>Use your browser menu → Install app / Add to Home screen.</template>
          </span>
        </div>
        <button v-if="installEvent" class="btn btn-primary sm" @click="install">Install</button>
      </div>
    </section>

    <div v-if="confirmLogout" class="warn card">
      <p>
        <strong>{{ history.pending.length }} workout(s) haven't synced yet.</strong>
        Signing out now will delete them from this device.
      </p>
      <div class="warn-actions">
        <button class="btn btn-secondary" @click="confirmLogout = false">Cancel</button>
        <button class="btn btn-danger" @click="signOut">Sign out anyway</button>
      </div>
    </div>
    <button v-else class="btn btn-secondary btn-block" @click="signOut">
      <Icon name="logout" :size="18" /> Sign out
    </button>
  </main>
</template>

<style scoped>
.page {
  display: grid;
  gap: 16px;
}
.profile {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
}
.avatar {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: var(--accent);
  color: var(--accent-ink);
  font-weight: 800;
  font-size: 1.1rem;
}
.who {
  display: grid;
  min-width: 0;
}
.who span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.small {
  font-size: 0.8125rem;
}
.group {
  display: grid;
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  min-height: 68px;
}
.row + .row {
  border-top: 1px solid var(--line);
}
.row-text {
  flex: 1;
  display: grid;
  gap: 1px;
}
.stepper {
  display: flex;
  align-items: center;
  border: 1px solid var(--line-strong);
  border-radius: 12px;
  background: var(--surface-2);
}
.stepper button {
  display: grid;
  place-items: center;
  width: 38px;
  height: 40px;
  color: var(--text-2);
}
.stepper span {
  min-width: 40px;
  text-align: center;
  font-weight: 650;
}
.btn.sm {
  min-height: 40px;
  padding: 0 14px;
  border-radius: 11px;
  font-size: 0.875rem;
}
.ok {
  color: var(--success);
}
.warn {
  padding: 16px;
  display: grid;
  gap: 12px;
  border-color: rgba(255, 107, 107, 0.35);
}
.warn-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
</style>
