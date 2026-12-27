<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount, useId } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { revealChoice } from './revealChoice'

const props = defineProps<{ items: { code: string; label: string }[]; tags?: boolean }>()
const selected = defineModel<string>({ required: true })
const id = useId()
const row = ref<HTMLElement>()
const choices = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const expanded = ref(false)
const cutoff = ref<number>()
let observer: ResizeObserver

// 隐藏项仍能测量，窗口、字体或分类更新后都按实际宽度判断能否排成一行。
function measure() {
  if (!row.value?.clientWidth || !choices.value || !toggle.value) return
  if (props.tags && window.innerWidth <= 980) {
    cutoff.value = undefined
    expanded.value = false
    revealChoice(choices.value)
    return
  }
  const width = row.value.getBoundingClientRect().width
  const gap = parseFloat(getComputedStyle(row.value).columnGap)
  const widths = Array.from(choices.value.children, (el) => el.getBoundingClientRect().width + gap)
  if (widths.reduce((sum, w) => sum + w, 0) <= width + gap) {
    cutoff.value = undefined
    expanded.value = false
    return
  }
  const active = props.items.findIndex((item) => item.code === selected.value)
  let space = width - toggle.value.getBoundingClientRect().width - (widths[active] ?? 0)
  let end = 0
  for (; end < widths.length; end++) {
    if (end === active) continue
    if (widths[end] > space) break
    space -= widths[end]
  }
  cutoff.value = end
}
function observe() {
  observer.disconnect()
  observer.observe(row.value!)
  observer.observe(toggle.value!)
  for (const el of choices.value!.children) observer.observe(el)
  measure()
}
onMounted(() => {
  observer = new ResizeObserver(measure)
  observe()
})
onBeforeUnmount(() => observer.disconnect())
watch(() => props.items, observe, { flush: 'post' })
watch(selected, measure, { flush: 'post' })
</script>
<template>
  <div ref="row" class="filter-row" :class="{ secondary: tags }">
    <div
      ref="choices"
      :id="id"
      class="choices"
      :class="tags ? 'tags' : 'categories'"
      role="group"
      :aria-label="tags ? '标签' : '分类'"
    >
      <button
        v-for="(item, index) in items"
        :key="item.code"
        :class="{
          chip: !tags,
          omitted: !expanded && cutoff !== undefined && index >= cutoff && item.code !== selected,
        }"
        :aria-pressed="item.code === selected"
        :title="item.label"
        @click="selected = tags && selected === item.code ? '' : item.code"
      >
        {{ tags ? '# ' + item.label : item.label }}
      </button>
    </div>
    <button
      ref="toggle"
      class="toggle"
      :class="{ omitted: cutoff === undefined }"
      :aria-controls="id"
      :aria-expanded="expanded"
      :aria-label="(expanded ? '收起' : '展开') + (tags ? '标签' : '分类')"
      @click="expanded = !expanded"
    >
      {{ expanded ? '收起' : '展开' }}
      <AppIcon name="down" :size="16" />
    </button>
  </div>
</template>
<style scoped>
.filter-row {
  display: flex;
  position: relative;
  align-items: flex-start;
  min-width: 0;
  column-gap: 8px;
}
.choices {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-wrap: wrap;
  column-gap: inherit;
  row-gap: 5px;
}
.choices button {
  flex: none;
  min-height: 40px;
  max-width: 100%;
  white-space: normal;
  overflow-wrap: anywhere;
  padding: 0 9px;
}
.omitted {
  position: absolute;
  visibility: hidden;
  top: 0;
  left: 0;
}
.secondary {
  border-top: var(--edge);
  padding-top: 4px;
  color: var(--muted);
  font-size: 13px;
}
.tags button {
  border-radius: 10px;
  min-height: 36px;
}
.tags button[aria-pressed='true'] {
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 28%, transparent);
  background: var(--tint);
  color: var(--accent);
}
.toggle {
  flex: none;
  min-height: 40px;
  gap: 4px;
  padding: 0 7px;
  color: var(--accent);
  font-size: 13px;
  border-radius: 10px;
}
.toggle[aria-expanded='true'] svg {
  transform: rotate(180deg);
}
@media (max-width: 980px) {
  .secondary .toggle {
    display: none;
  }
  .tags {
    position: relative;
    flex-wrap: nowrap;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    gap: 3px;
    padding-right: 14px;
    mask-image: linear-gradient(to right, #000 calc(100% - 14px), transparent);
  }
  .tags button {
    position: static;
    visibility: visible;
    height: 38px;
    min-height: 38px;
    white-space: nowrap;
    max-width: none;
    padding-inline: 8px;
  }
}
@media (max-width: 720px) {
  .filter-row {
    column-gap: 4px;
  }
  .choices button,
  .toggle {
    min-height: 40px;
    font-size: 13px;
    padding-inline: 8px;
  }
}
</style>
