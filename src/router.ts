import { createRouter, createWebHistory } from 'vue-router'
import { auth, checkSession } from './stores/auth'

export const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  routes: [
    { path: '/login', name: 'login', component: () => import('./views/AuthView.vue'), meta: { public: true } },
    { path: '/register', name: 'register', component: () => import('./views/AuthView.vue'), meta: { public: true } },
    { path: '/', name: 'home', component: () => import('./views/HomeView.vue') },
    { path: '/workout/:workoutKey', name: 'workout', component: () => import('./views/WorkoutView.vue'), props: true },
    { path: '/session', name: 'session', component: () => import('./views/SessionView.vue'), meta: { hideNav: true } },
    { path: '/history', name: 'history', component: () => import('./views/HistoryView.vue') },
    { path: '/progress', name: 'progress', component: () => import('./views/ProgressView.vue') },
    { path: '/exercise/:exerciseKey', name: 'exercise', component: () => import('./views/ExerciseView.vue'), props: true },
    { path: '/account', name: 'account', component: () => import('./views/AccountView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (to) => {
  // With a cached user, navigate immediately and verify in the background.
  if (!auth.user) await checkSession()
  else void checkSession()

  if (!to.meta.public && !auth.user) return { name: 'login', query: to.path !== '/' ? { next: to.fullPath } : {} }
  if (to.meta.public && auth.user) return { name: 'home' }
})
