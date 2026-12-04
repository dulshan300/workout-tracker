<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ANIMS } from '../anim/exercises'
import { FLOOR, blend, repPhase, solve, type Vec } from '../anim/rig'

const props = withDefaults(
  defineProps<{ exercise: string; paused?: boolean; /** Fixed 0..1 phase instead of animating. */ phase?: number }>(),
  { paused: false, phase: undefined },
)

const anim = computed(() => ANIMS[props.exercise])
const t = ref(0)
const root = ref<SVGSVGElement>()

const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
let visible = false
let raf = 0
let startedAt = 0
let observer: IntersectionObserver | undefined

function frame(now: number) {
  const a = anim.value
  if (!a) return
  if (!startedAt) startedAt = now
  t.value = repPhase((now - startedAt) / 1000, a.period)
  raf = requestAnimationFrame(frame)
}

function sync() {
  cancelAnimationFrame(raf)
  raf = 0
  if (props.phase !== undefined || reducedMotion) {
    t.value = props.phase ?? 1
    return
  }
  if (visible && !props.paused) raf = requestAnimationFrame(frame)
}

onMounted(() => {
  observer = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting
    sync()
  })
  if (root.value) observer.observe(root.value)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  observer?.disconnect()
})
watch(() => [props.paused, props.exercise, props.phase], sync)

const joints = computed(() => {
  const a = anim.value
  return a ? solve(blend(a.start, a.end, t.value), a.view) : undefined
})
const back = computed(() => (anim.value?.back && joints.value ? anim.value.back(joints.value) : []))
const front = computed(() => (anim.value?.front && joints.value ? anim.value.front(joints.value) : []))

const pts = (...p: Vec[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
</script>

<template>
  <svg ref="root" class="anim" viewBox="0 0 200 150" role="img" :aria-label="`${exercise} demonstration`">
    <line class="floor" x1="8" :y1="FLOOR + 1" x2="192" :y2="FLOOR + 1" />
    <template v-if="joints && anim">
      <component :is="s.tag" v-for="(s, i) in back" :key="'b' + i" :class="s.cls" v-bind="s.attrs">{{ s.text }}</component>

      <!-- far limbs -->
      <g class="limb far">
        <polyline :points="pts(anim.view === 'front' ? joints.hipL : joints.hip, joints.knee2, joints.ankle2, joints.toe2)" />
        <polyline :points="pts(anim.view === 'front' ? joints.shoulderL : joints.shoulder, joints.elbow2, joints.wrist2)" />
      </g>

      <!-- torso + head -->
      <g class="limb body">
        <template v-if="anim.view === 'front'">
          <polyline class="torso-front" :points="pts(joints.shoulderL, joints.shoulderR)" />
          <polyline class="torso-front" :points="pts(joints.hipL, joints.hipR)" />
          <polyline class="torso-front wide" :points="pts(joints.hip, joints.shoulder)" />
        </template>
        <polyline v-else class="torso" :points="pts(joints.hip, joints.shoulder)" />
        <circle class="head" :cx="joints.head[0]" :cy="joints.head[1]" r="8" />
      </g>

      <!-- near limbs -->
      <g class="limb near">
        <polyline :points="pts(joints.hipR, joints.knee, joints.ankle, joints.toe)" />
        <polyline :points="pts(joints.shoulderR, joints.elbow, joints.wrist)" />
      </g>

      <component :is="s.tag" v-for="(s, i) in front" :key="'f' + i" :class="s.cls" v-bind="s.attrs">{{ s.text }}</component>
    </template>
  </svg>
</template>

<style scoped>
.anim {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}
.floor {
  stroke: var(--line-strong);
  stroke-width: 2;
  stroke-linecap: round;
}
.limb polyline,
.limb circle {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.limb polyline {
  stroke-width: 7;
}
.near polyline,
.body polyline {
  stroke: var(--figure);
}
.far polyline {
  stroke: var(--figure-far);
}
.torso {
  stroke-width: 11 !important;
}
.torso-front {
  stroke-width: 8 !important;
}
.torso-front.wide {
  stroke-width: 15 !important;
}
.head {
  fill: var(--figure) !important;
  stroke: none !important;
}
.machine {
  stroke: var(--equip);
  fill: var(--equip);
  stroke-linecap: round;
}
line.machine {
  stroke-width: 4;
}
.pad {
  fill: var(--equip-pad);
  stroke: var(--equip-pad);
  stroke-linecap: round;
}
.weight {
  fill: var(--accent);
  stroke: var(--accent);
  stroke-linecap: round;
}
circle.weight {
  stroke: none;
}
.bar {
  fill: var(--bar);
  stroke: var(--bar);
  stroke-linecap: round;
}
.cable {
  stroke: var(--cable);
  stroke-width: 1.2;
  fill: none;
}
.label {
  fill: var(--accent);
  font-size: 10px;
  font-weight: 700;
  stroke: none;
}
</style>
