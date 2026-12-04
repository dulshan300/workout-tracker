<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BottomNav from './components/BottomNav.vue'
import { auth } from './stores/auth'
import { loadHistory } from './stores/history'

const route = useRoute()
const router = useRouter()
const showNav = computed(() => !!auth.user && !route.meta.public && !route.meta.hideNav)

// Load history once signed in; send to login when the session expires.
watch(
  () => auth.user?.id,
  (id, prev) => {
    if (id) void loadHistory()
    else if (prev) void router.replace({ name: 'login' })
  },
  { immediate: true },
)
</script>

<template>
  <RouterView v-slot="{ Component }">
    <Transition name="fade" mode="out-in">
      <component :is="Component" />
    </Transition>
  </RouterView>
  <BottomNav v-if="showNav" />
</template>

<style>
.fade-enter-active,
.fade-leave-active {
  transition:
    opacity 0.14s ease,
    transform 0.14s ease;
}
.fade-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.fade-leave-to {
  opacity: 0;
}
</style>
