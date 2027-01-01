<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { scenes, sceneUrl, specs } from '@/modules/github/poster/templates'
import type { Template } from '@/modules/github/ranking'
import AppSelect from '@/components/AppSelect.vue'
import { templates, languages, modes, periods } from '@/modules/github/ranking'
import type { filters } from '../filters'
const props = defineProps<{
  filter: ReturnType<typeof filters>
  view: string
  selected: Template
  personal: string
  defaultTheme: string
  temporary: boolean
}>()
const emit = defineEmits<{
  reveal: []
  choose: [value: string]
  change: [patch: Record<string, string>]
}>()
function select(value: string | number | boolean) {
  emit('choose', String(value))
}
const expanded = ref(false)
function toggleSettings() {
  if (!expanded.value) emit('reveal')
  expanded.value = !expanded.value
}
// 切换视图不强制滚动，避免吸顶栏操作时页面跳动；结果高度变化由内容自然衔接。
function switchView(key: string) {
  emit('change', { view: key })
}
const themes = Object.keys(templates) as Template[]
function hideImage(event: Event) {
  const image = event.target as HTMLImageElement
  image.hidden = true
}
function step(offset: number) {
  select(themes[(themes.indexOf(props.selected) + offset + themes.length) % themes.length])
}
</script>
<template>
  <section class="ranking-controls">
    <div class="view-row">
      <div class="switcher" role="group" aria-label="显示方式">
        <button
          v-for="(label, key) in { poster: '海报', list: '列表' }"
          :key="key"
          class="quiet"
          :aria-pressed="view === key"
          @click="switchView(key)"
        >
          <AppIcon :name="key" :size="17" />
          {{ label }}
        </button>
      </div>
      <button
        class="show-settings"
        :aria-expanded="expanded"
        aria-controls="rank-settings"
        @click="toggleSettings"
      >
        {{ view === 'poster' ? '筛选与模板' : '榜单筛选' }}
        <AppIcon name="down" :size="16" />
      </button>
    </div>
    <div id="rank-settings" :class="{ expanded }">
      <div class="filters">
        <div v-if="filter.available.length > 1" data-short="排行">
          <span>排行方式</span>
          <AppSelect
            mobile-sheet
            aria-label="排行方式"
            :model-value="filter.mode"
            @change="emit('change', { mode: String($event), period: '' })"
            :options="filter.available.map((value) => ({ value, label: modes[value] }))"
          />
        </div>
        <div v-if="filter.ranges.length > 1" data-short="周期">
          <span>统计周期</span>
          <AppSelect
            mobile-sheet
            aria-label="统计周期"
            :model-value="filter.period"
            @change="emit('change', { period: String($event) })"
            :options="filter.ranges.map((value) => ({ value, label: periods[value] }))"
          />
        </div>
        <div v-if="filter.mode === 'trend'" data-short="语言">
          <span>编程语言</span>
          <AppSelect
            mobile-sheet
            aria-label="编程语言"
            :model-value="filter.language"
            @change="emit('change', { language: String($event) })"
            :options="languages"
          />
        </div>
      </div>
      <div v-if="view === 'poster'" class="themes">
        <div class="theme-label">
          <span>海报模板</span>
          <span class="default-theme" v-if="selected === defaultTheme">默认</span>
          <button v-else-if="personal" class="reset-template" @click="emit('choose', '')">
            恢复默认
          </button>
        </div>
        <div class="theme-picker">
          <AppSelect
            mobile-sheet
            aria-label="海报模板"
            :model-value="selected"
            @change="select"
            :options="templates"
          >
            <template #prefix>
              <span class="swatch" :style="{ '--tone': specs[scenes[selected]][1] }" aria-hidden="true">
                <img
                  :key="selected"
                  :src="sceneUrl(scenes[selected])"
                  alt=""
                  crossorigin="anonymous"
                  @error="hideImage"
                />
              </span>
            </template>
          </AppSelect>
          <div class="steps">
            <button aria-label="上一个模板" title="上一个模板" @click="step(-1)">
              <AppIcon name="down" :size="17" />
            </button>
            <button aria-label="下一个模板" title="下一个模板" @click="step(1)">
              <AppIcon name="down" :size="17" />
            </button>
          </div>
        </div>
        <small v-if="temporary">本次选择仅在当前页面有效</small>
      </div>
    </div>
  </section>
</template>
<style scoped>
.ranking-controls,
#rank-settings {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
}
.show-settings {
  display: none;
}
.default-theme {
  font-size: 12px;
  color: var(--muted);
}
.switcher,
.filters,
.theme-picker {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.switcher {
  background: var(--weak);
  border-radius: 12px;
  padding: 4px;
  gap: 4px;
}
.switcher .quiet {
  min-height: 36px;
  border-radius: 9px;
  color: var(--muted);
  background: transparent;
  box-shadow: none;
}
:where(.switcher) .quiet[aria-pressed='true'] {
  background: var(--surface);
  color: var(--accent);
  box-shadow: 0 2px 6px #06152d19;
}
.filters > div:only-child {
  grid-column: 1/-1;
}
.filters span,
.theme-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 22px;
  margin-bottom: 6px;
  font-size: 13px;
  color: var(--muted);
}
/* 桌面端与「默认」同处标签行，用文字按钮而不是浅底实体按钮。 */
.theme-label .reset-template {
  min-height: 28px;
  padding: 0;
  border-radius: 0;
  background: transparent;
  color: var(--action-color);
  font-size: 13px;
  font-weight: 500;
}
@media (hover: hover) and (pointer: fine) {
  .theme-label .reset-template:enabled:hover {
    color: var(--action-hover);
  }
}
.theme-picker {
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
}
.ranking-controls :deep(.mobile-picker) {
  justify-content: space-between;
  background: color-mix(in srgb, var(--weak) 65%, var(--surface));
  width: 100%;
  border-radius: 10px;
  padding-inline: 10px;
}
.ranking-controls :deep(.mobile-picker span:last-of-type) {
  margin-right: auto;
}
.ranking-controls .app-select.el-select {
  width: 100%;
}
.ranking-controls :deep(.el-select__wrapper) {
  padding-inline: 12px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--weak) 65%, var(--surface));
  box-shadow: none;
}
@media (hover: hover) and (pointer: fine) {
  .ranking-controls :deep(.el-select__wrapper:hover) {
    background: var(--weak);
  }
}
.ranking-controls :deep(.el-select__wrapper.is-focused) {
  box-shadow: inset 0 0 0 1px var(--blue);
}
.swatch {
  display: block;
  width: 28px;
  height: 26px;
  border-radius: 5px;
  background: linear-gradient(155deg, #fff7dc 24%, var(--tone) 80%);
}
.swatch img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: bottom;
  border-radius: 5px;
}
/* 与模板选择框同底色；手机上悬停状态会粘住，因此按钮自身不再另加悬停底色。 */
.steps {
  display: flex;
  align-items: center;
  background: color-mix(in srgb, var(--weak) 65%, var(--surface));
  border-radius: 10px;
}
.steps button {
  width: 42px;
  height: 42px;
  border-radius: 10px;
}
.steps button:first-child svg {
  transform: rotate(90deg);
}
.steps button:last-child svg {
  transform: rotate(-90deg);
}
.steps::before {
  content: '';
  width: 1px;
  height: 16px;
  background: var(--line);
  order: 1;
}
.steps button:last-child {
  order: 2;
}
@media (max-width: 900px) {
  .view-row {
    display: grid;
    align-items: center;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 12px;
  }
  .switcher .quiet {
    min-height: 44px;
    padding: 0 4px;
    gap: 5px;
  }
  .show-settings {
    display: flex;
    min-height: 44px;
    font-size: 14px;
    color: var(--accent);
    padding: 0 4px;
  }
  .show-settings[aria-expanded='true'] svg {
    transform: rotate(180deg);
  }
  #rank-settings:not(.expanded) {
    display: none;
  }
  .ranking-controls,
  #rank-settings {
    gap: 10px;
  }
  .filters span,
  .theme-label {
    margin-bottom: 3px;
  }
}
@media (max-width: 720px) {
  .ranking-controls {
    background: var(--surface);
    border-radius: 12px;
    padding: 0 5px;
    box-shadow: var(--soft);
  }
  /* 只固定收起的单行工具栏，展开后可随页面滚走，给海报让出空间。 */
  .ranking-controls:not(:has(#rank-settings.expanded)) {
    position: sticky;
    top: 0;
    z-index: 2;
  }
  .view-row {
    gap: 8px;
    grid-template-columns: minmax(0, 158px) auto;
    justify-content: space-between;
  }
  .switcher {
    padding: 3px;
    border-radius: 10px;
    gap: 2px;
  }
  .switcher .quiet {
    position: relative;
    min-height: 30px;
    font-size: 13px;
    border-radius: 8px;
  }
  .switcher .quiet::after {
    content: '';
    position: absolute;
    inset: -7px 0;
  }
  .show-settings {
    font-size: 13px;
    align-items: center;
    justify-content: flex-end;
    padding-right: 8px;
    gap: 4px;
  }
  #rank-settings {
    padding: 0 2px 2px;
    border-top: var(--edge);
  }
  .ranking-controls,
  #rank-settings {
    gap: 0;
  }
  .filters,
  .themes,
  .theme-picker {
    gap: 6px;
    align-items: center;
  }
  .filters > div,
  .theme-picker {
    min-height: 44px;
  }
  .filters > div {
    display: flex;
    position: relative;
    align-items: center;
  }
  .filters > div > span {
    display: none;
  }
  .filters > div::before {
    content: attr(data-short);
    position: absolute;
    left: 9px;
    z-index: 1;
    pointer-events: none;
    font-size: 12px;
    color: var(--muted);
  }
  .ranking-controls :deep(.mobile-picker) {
    position: relative;
    min-height: 32px;
    border-radius: 8px;
    font-size: 13px;
    padding: 0 6px;
    gap: 4px;
    white-space: nowrap;
  }
  .filters :deep(.mobile-picker) {
    padding-left: 40px;
  }
  .ranking-controls :deep(.mobile-picker::after) {
    content: '';
    position: absolute;
    inset: -6px 0;
  }
  .themes {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .theme-label {
    grid-area: 1/2;
    height: 44px;
    margin: 0;
    justify-content: center;
    min-width: 54px;
  }
  .theme-label > span:first-child {
    display: none;
  }
  .theme-label .reset-template {
    position: relative;
    min-height: 32px;
    padding-inline: 5px;
    font-size: 13px;
    border-radius: 8px;
    background: color-mix(in srgb, var(--weak) 65%, var(--surface));
  }
  .theme-label .reset-template::after {
    content: '';
    position: absolute;
    inset: -6px 0;
  }
  .themes small {
    grid-column: 1/-1;
    padding-bottom: 6px;
  }
  .ranking-controls .swatch {
    flex: none;
    width: 19px;
    height: 19px;
    margin: 0;
  }
  .steps {
    height: 32px;
    border-radius: 8px;
  }
  .steps button {
    min-height: 44px;
    min-width: 44px;
  }
}
@media (max-width: 350px) {
  .themes,
  .theme-picker {
    gap: 4px;
  }
  .theme-picker :deep(.mobile-picker) {
    padding: 0 4px;
    gap: 3px;
  }
  .ranking-controls .swatch {
    width: 16px;
    height: 16px;
  }
}
</style>
