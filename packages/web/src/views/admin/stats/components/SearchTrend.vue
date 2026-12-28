<script setup lang="ts">
import { computed, ref } from 'vue'
import type { summarize } from '../stats'
const props = defineProps<{ data: ReturnType<typeof summarize> }>()
const series = { searches: '搜索次数', unlocks: '解锁次数' }
const axis = new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 1 })
const days = computed(() => props.data.days)
const active = ref<number>()
const highlight = computed(() => days.value[active.value ?? -1])
const peak = computed(() => days.value.reduce((n, d) => Math.max(n, d.searches, d.unlocks), 1))
// 等距自然日，纵轴刻度取整，只有一天时在中间画点。
const ceiling = computed(() => {
  const step = 10 ** Math.floor(Math.log10(peak.value))
  return Math.ceil(peak.value / step) * step
})
const x = (i: number) => (days.value.length === 1 ? 50 : (100 * i) / (days.value.length - 1))
const y = (n: number) => 100 - (100 * n) / ceiling.value
const lines = computed(() => {
  const points = (key: keyof typeof series) => days.value.map((d, i) => x(i) + ',' + y(d[key])).join(' ')
  return { searches: points('searches'), unlocks: points('unlocks') }
})
function inspect(event: PointerEvent) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const fraction = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
  active.value = Math.round(fraction * (days.value.length - 1))
}
</script>
<template>
  <div class="trend">
    <div class="totals">
      <div v-for="(name, key) in series" :key :class="key">
        <span>{{ name }}</span>
        <strong>{{ data[key].toLocaleString('zh-CN') }}</strong>
      </div>
    </div>
    <template v-if="days.length">
      <div class="plot" @pointermove="inspect" @pointerleave="active = undefined">
        <span class="tick top">{{ axis.format(ceiling) }}</span>
        <span v-if="ceiling % 2 === 0" class="tick mid">{{ axis.format(ceiling / 2) }}</span>
        <span class="tick base">0</span>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline
            v-for="(_, key) in series"
            :key
            :class="key"
            :points="lines[key]"
            vector-effect="non-scaling-stroke"
          />
        </svg>
        <template v-for="(_, key) in series" :key>
          <template v-if="days.length <= 14">
            <i
              v-for="(day, i) in days"
              :key="day.date"
              :class="key"
              :style="{ left: x(i) + '%', top: y(day[key]) + '%' }"
            />
          </template>
        </template>
        <div v-if="highlight" class="marker" :style="{ left: x(active!) + '%' }">
          <div :class="{ flip: x(active!) > 50 }">
            <b>{{ highlight.date }}</b>
            <span>搜索 {{ highlight.searches }}</span>
            <span>解锁 {{ highlight.unlocks }}</span>
          </div>
        </div>
      </div>
      <div class="dates">
        <time>{{ days[0].date }}</time>
        <time v-if="days.length > 1">{{ days.at(-1)!.date }}</time>
      </div>
    </template>
  </div>
</template>
<style scoped>
.trend {
  font-variant-numeric: tabular-nums;
  margin: 22px 0 12px;
}
.totals {
  display: flex;
  gap: 12px;
  margin-bottom: 30px;
}
.totals > div {
  min-width: 0;
  flex: 1;
  padding: 14px 18px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--series) 8%, var(--surface));
}
.searches {
  --series: light-dark(#316cc5, #81b6ff);
}
.unlocks {
  --series: light-dark(#098d83, #4edcc7);
}
.totals span::before {
  content: '';
  display: inline-block;
  background: var(--series);
  width: 9px;
  height: 9px;
  border-radius: 50%;
  margin-right: 8px;
}
strong {
  display: block;
  font-size: clamp(22px, 3vw, 32px);
  line-height: 1.3;
  margin-top: 4px;
}
.plot {
  position: relative;
  margin: 0 6px 0 42px;
  height: 218px;
  cursor: crosshair;
  background: linear-gradient(var(--line) 1px, transparent 1px) 0 0 / 100% 25%;
  border-bottom: var(--edge);
}
svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}
polyline {
  stroke: var(--series);
  stroke-width: 2.5;
  fill: none;
  stroke-linejoin: round;
  stroke-linecap: round;
}
i {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--surface);
  border: 2px solid var(--series);
}
.tick,
.dates {
  font-size: 12px;
  color: var(--muted);
}
.mid {
  top: 50%;
}
.tick {
  white-space: nowrap;
  position: absolute;
  right: calc(100% + 9px);
  transform: translateY(-50%);
}
.base {
  top: 100%;
}
.dates {
  display: flex;
  justify-content: space-between;
  margin: 10px 0 0 40px;
}
.marker {
  position: absolute;
  top: 0;
  bottom: 0;
  border-left: 1px dashed var(--muted);
  pointer-events: none;
}
.marker > div {
  position: absolute;
  min-width: max-content;
  top: 12px;
  left: 6px;
  display: grid;
  gap: 4px;
  white-space: nowrap;
  font-size: 13px;
  background: var(--surface);
  border-radius: 10px;
  padding: 10px 12px;
  box-shadow: 0 4px 24px #08214630;
}
.marker .flip {
  left: auto;
  right: 6px;
}
@media (max-width: 600px) {
  .plot {
    height: 152px;
  }
  .totals > div {
    padding: 10px;
  }
}
</style>
