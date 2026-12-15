<script setup lang="ts">
import { templates, languages, modes, periods } from '@/modules/github/ranking'
import type { filters } from '../filters'
defineProps<{
  filter: ReturnType<typeof filters>
  view: string
  selected: string
  personal: string
  defaultTheme: string
  temporary: boolean
}>()
const emit = defineEmits<{ choose: [value: string]; change: [patch: Record<string, string>] }>()
function select(event: Event) {
  emit('choose', (event.target as HTMLSelectElement).value)
  emit('change', { view: 'poster' })
}
</script>
<template>
  <section class="ranking-controls">
    <div class="buttonrow">
      <select
        v-if="filter.available.length > 1"
        aria-label="排行方式"
        :value="filter.mode"
        @change="emit('change', { mode: ($event.target as HTMLSelectElement).value, period: '' })"
      >
        <option v-for="m in filter.available" :key="m" :value="m">{{ modes[m] }}</option>
      </select>
      <select
        aria-label="统计周期"
        :value="filter.period"
        @change="emit('change', { period: ($event.target as HTMLSelectElement).value })"
      >
        <option v-for="p in filter.ranges" :key="p" :value="p">{{ periods[p] }}</option>
      </select>
      <select
        v-if="filter.mode === 'trend'"
        aria-label="编程语言"
        :value="filter.language"
        @change="emit('change', { language: ($event.target as HTMLSelectElement).value })"
      >
        <option v-for="(l, key) in languages" :key="key" :value="key">{{ l }}</option>
      </select>
      <div class="switcher">
        <button
          class="quiet"
          :aria-pressed="view === 'poster'"
          @click="emit('change', { view: 'poster' })"
        >
          海报
        </button>
        <button class="quiet" :aria-pressed="view === 'list'" @click="emit('change', { view: 'list' })">
          列表
        </button>
      </div>
    </div>
    <div class="buttonrow">
      <select aria-label="海报模板" :value="selected" @change="select">
        <option v-for="(name, key) in templates" :value="key" :key="key">
          {{ name }}{{ key === defaultTheme ? '（默认）' : '' }}
        </option>
      </select>
      <button class="link" :disabled="!personal" @click="emit('choose', '')">恢复默认</button>
      <span v-if="temporary">本次选择仅在当前页面有效</span>
    </div>
  </section>
</template>
<style scoped>
.ranking-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 20px;
  justify-content: space-between;
}
select {
  border: var(--edge);
  background: var(--surface);
  border-radius: 14px;
  padding: 10px;
}
.switcher {
  display: flex;
  align-items: center;
  background: var(--surface);
  border-radius: 16px;
  padding: 3px;
}
.switcher .quiet {
  min-height: 36px;
  background: transparent;
  border-radius: 13px;
  padding: 0 12px;
}
.switcher .quiet[aria-pressed='true'] {
  background: var(--button);
  color: white;
}
@media (max-width: 500px) {
  select {
    font-size: 14px;
    padding: 9px 5px;
  }
  .switcher .quiet {
    padding: 0 8px;
  }
}
</style>
