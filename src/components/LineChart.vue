<script setup lang="ts">
import { computed, ref } from 'vue'

export interface ChartPoint {
  date: string
  value: number
  detail: string
}

const props = withDefaults(defineProps<{ points: ChartPoint[]; unit?: string; spark?: boolean }>(), {
  unit: '',
  spark: false,
})

const W = 320
const H = computed(() => (props.spark ? 44 : 170))
const pad = computed(() => (props.spark ? { l: 3, r: 3, t: 5, b: 5 } : { l: 34, r: 12, t: 14, b: 24 }))

const domain = computed(() => {
  const vals = props.points.map((p) => p.value)
  let min = Math.min(...vals)
  let max = Math.max(...vals)
  if (min === max) {
    min -= 1
    max += 1
  }
  const span = max - min
  return { min: Math.max(0, min - span * 0.15), max: max + span * 0.15 }
})

const xy = computed(() => {
  const { l, r, t, b } = pad.value
  const n = props.points.length
  const { min, max } = domain.value
  return props.points.map((p, i) => ({
    x: n === 1 ? (l + W - r) / 2 : l + (i / (n - 1)) * (W - l - r),
    y: t + (1 - (p.value - min) / (max - min)) * (H.value - t - b),
  }))
})

const path = computed(() => xy.value.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '))
const area = computed(() => {
  const pts = xy.value
  if (pts.length < 2) return ''
  const base = H.value - pad.value.b
  return `${path.value} L${pts[pts.length - 1]!.x.toFixed(1)} ${base} L${pts[0]!.x.toFixed(1)} ${base} Z`
})

const ticks = computed(() => {
  const { min, max } = domain.value
  const { t, b } = pad.value
  return [0, 0.5, 1].map((f) => ({
    y: t + f * (H.value - t - b),
    label: String(Math.round(max - f * (max - min))),
  }))
})

const active = ref<number | null>(null)
const svg = ref<SVGSVGElement>()

function pick(e: PointerEvent) {
  if (props.spark || !svg.value) return
  const rect = svg.value.getBoundingClientRect()
  const x = ((e.clientX - rect.left) / rect.width) * W
  let best = 0
  xy.value.forEach((p, i) => {
    if (Math.abs(p.x - x) < Math.abs(xy.value[best]!.x - x)) best = i
  })
  active.value = best
}

const tip = computed(() => {
  if (active.value === null) return null
  const p = props.points[active.value]
  const c = xy.value[active.value]
  if (!p || !c) return null
  const f = c.x / W
  // Keep the tooltip inside the chart near the edges.
  const shift = f < 0.25 ? '-12%' : f > 0.75 ? '-88%' : '-50%'
  return { ...p, left: `${f * 100}%`, shift }
})
const lastIndex = computed(() => props.points.length - 1)
</script>

<template>
  <div class="chart" :class="{ spark }">
    <svg
      ref="svg"
      :viewBox="`0 0 ${W} ${H}`"
      preserveAspectRatio="none"
      :style="{ aspectRatio: `${W} / ${H}` }"
      role="img"
      :aria-label="`Chart of ${points.length} sessions`"
      @pointerdown="pick"
      @pointermove="pick"
      @pointerleave="$event.pointerType === 'mouse' && (active = null)"
    >
      <defs>
        <linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="var(--accent)" stop-opacity="0.18" />
          <stop offset="1" stop-color="var(--accent)" stop-opacity="0" />
        </linearGradient>
      </defs>
      <template v-if="!spark">
        <g v-for="tk in ticks" :key="tk.y">
          <line class="grid" :x1="pad.l" :x2="W - pad.r" :y1="tk.y" :y2="tk.y" />
          <text class="tick num" :x="pad.l - 6" :y="tk.y + 3.5" text-anchor="end">{{ tk.label }}</text>
        </g>
        <text class="tick" :x="pad.l" :y="H - 6">{{ points[0]?.date }}</text>
        <text v-if="points.length > 1" class="tick" :x="W - pad.r" :y="H - 6" text-anchor="end">{{ points[lastIndex]?.date }}</text>
      </template>
      <path v-if="area" :d="area" fill="url(#chart-fill)" />
      <path class="line" :d="path" vector-effect="non-scaling-stroke" />
      <line
        v-if="tip && active !== null"
        class="cross"
        :x1="xy[active]!.x"
        :x2="xy[active]!.x"
        :y1="pad.t"
        :y2="H - pad.b"
        vector-effect="non-scaling-stroke"
      />
    </svg>
    <!-- Markers in HTML so they stay round when the SVG stretches. -->
    <span
      v-for="(p, i) in xy"
      v-show="!spark || i === lastIndex"
      :key="i"
      class="dot"
      :class="{ on: active === i }"
      :style="{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }"
    />
    <div v-if="tip" class="tip" :style="{ left: tip.left, transform: `translate(${tip.shift}, -100%)` }">
      <strong class="num">{{ tip.detail }}</strong>
      <span>{{ tip.date }}</span>
    </div>
  </div>
</template>

<style scoped>
.chart {
  position: relative;
  touch-action: pan-y;
  user-select: none;
}
svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}
.grid {
  stroke: var(--line);
  stroke-width: 1;
}
.tick {
  fill: var(--text-3);
  font-size: 10px;
}
.line {
  fill: none;
  stroke: var(--accent);
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.cross {
  stroke: var(--text-3);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}
.dot {
  position: absolute;
  width: 8px;
  height: 8px;
  margin: -4px 0 0 -4px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 0 2px var(--surface);
  pointer-events: none;
  transition: transform 0.1s ease;
}
.dot.on {
  transform: scale(1.5);
}
.spark .dot {
  width: 7px;
  height: 7px;
  margin: -3.5px 0 0 -3.5px;
}
.tip {
  position: absolute;
  top: -8px;
  transform: translate(-50%, -100%);
  display: grid;
  gap: 1px;
  padding: 6px 10px;
  border-radius: 10px;
  background: var(--surface-3);
  border: 1px solid var(--line-strong);
  font-size: 0.75rem;
  color: var(--text-2);
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);
}
.tip strong {
  color: var(--text);
  font-size: 0.875rem;
}
</style>
