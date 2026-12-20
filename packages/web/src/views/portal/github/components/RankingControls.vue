<script setup lang="ts">
import AppSelect from '@/components/AppSelect.vue'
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
function select(value: string | number | boolean) {
  emit('choose', String(value))
  emit('change', { view: 'poster' })
}
</script>
<template>
  <section class="ranking-controls">
    <div class="buttonrow">
      <AppSelect
        v-if="filter.available.length > 1"
        aria-label="排行方式"
        :model-value="filter.mode"
        @change="emit('change', { mode: String($event), period: '' })"
        :options="filter.available.map((value) => ({ value, label: modes[value] }))"
      />
      <AppSelect
        aria-label="统计周期"
        :model-value="filter.period"
        @change="emit('change', { period: String($event) })"
        :options="filter.ranges.map((value) => ({ value, label: periods[value] }))"
      />
      <AppSelect
        v-if="filter.mode === 'trend'"
        aria-label="编程语言"
        :model-value="filter.language"
        @change="emit('change', { language: String($event) })"
        :options="languages"
      />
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
      <AppSelect
        aria-label="海报模板"
        :model-value="selected"
        @change="select"
        :options="
          Object.entries(templates).map(([value, name]) => ({
            value,
            label: name + (value === defaultTheme ? '（默认）' : ''),
          }))
        "
      />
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
.ranking-controls .app-select {
  width: 136px;
}
.ranking-controls .buttonrow:last-child .app-select {
  width: 180px;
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
  .switcher .quiet {
    padding: 0 8px;
  }
}
</style>
