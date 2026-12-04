<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { login, register } from '../stores/auth'
import ExerciseAnimation from '../components/ExerciseAnimation.vue'

const route = useRoute()
const router = useRouter()
const isRegister = computed(() => route.name === 'register')

const name = ref('')
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const busy = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
  if (isRegister.value && password.value.length < 8) {
    error.value = 'Password must be at least 8 characters.'
    return
  }
  busy.value = true
  try {
    if (isRegister.value) await register(name.value, email.value, password.value)
    else await login(email.value, password.value)
    const next = typeof route.query.next === 'string' && route.query.next.startsWith('/') ? route.query.next : '/'
    await router.replace(next)
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="auth">
    <div class="hero">
      <ExerciseAnimation exercise="bench-press" class="hero-anim" />
      <div class="brand">
        <img src="/favicon.svg" alt="" width="36" height="36" />
        <span>Workout Tracker</span>
      </div>
      <h1>{{ isRegister ? 'Create your account' : 'Welcome back' }}</h1>
      <p class="muted">
        {{ isRegister ? 'Follow your A/B/C plan and track every set.' : 'Sign in to continue your training.' }}
      </p>
    </div>

    <form class="form" novalidate @submit.prevent="submit">
      <div v-if="isRegister" class="field">
        <label for="name">Name <span class="opt">(optional)</span></label>
        <input id="name" v-model="name" class="input" autocomplete="name" maxlength="60" />
      </div>
      <div class="field">
        <label for="email">Email</label>
        <input
          id="email"
          v-model="email"
          class="input"
          type="email"
          inputmode="email"
          autocomplete="email"
          autocapitalize="off"
          required
        />
      </div>
      <div class="field">
        <label for="password">Password</label>
        <div class="pw">
          <input
            id="password"
            v-model="password"
            class="input"
            :type="showPassword ? 'text' : 'password'"
            :autocomplete="isRegister ? 'new-password' : 'current-password'"
            required
            minlength="8"
          />
          <button type="button" class="pw-toggle" @click="showPassword = !showPassword">
            {{ showPassword ? 'Hide' : 'Show' }}
          </button>
        </div>
        <p v-if="isRegister" class="hint">At least 8 characters.</p>
      </div>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <button class="btn btn-primary btn-block" :disabled="busy || !email || !password">
        {{ busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in' }}
      </button>

      <p class="switch muted">
        <template v-if="isRegister">
          Already have an account? <RouterLink :to="{ name: 'login', query: route.query }">Sign in</RouterLink>
        </template>
        <template v-else>
          New here? <RouterLink :to="{ name: 'register', query: route.query }">Create an account</RouterLink>
        </template>
      </p>
    </form>
  </main>
</template>

<style scoped>
.auth {
  min-height: 100dvh;
  max-width: 440px;
  margin: 0 auto;
  padding: calc(12px + var(--safe-t)) 20px calc(24px + var(--safe-b));
  display: flex;
  flex-direction: column;
}
.hero {
  display: grid;
  gap: 8px;
  margin-bottom: 28px;
}
.hero-anim {
  max-width: 300px;
  margin: 0 auto -8px;
  opacity: 0.95;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
  margin-bottom: 14px;
}
.brand img {
  border-radius: 9px;
}
.form {
  display: grid;
  gap: 16px;
}
.opt {
  color: var(--text-3);
  font-weight: 500;
}
.pw {
  position: relative;
}
.pw .input {
  padding-right: 72px;
}
.pw-toggle {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  padding: 8px 10px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-2);
}
.hint {
  font-size: 0.8125rem;
  color: var(--text-3);
}
.error {
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 0.9375rem;
}
.form .btn {
  margin-top: 6px;
}
.switch {
  text-align: center;
  font-size: 0.9375rem;
}
.switch a {
  color: var(--accent);
  font-weight: 600;
}
</style>
