<script setup lang="ts">
import { ref, watch } from 'vue'
import { revealChoice } from './revealChoice'

const props = defineProps<{ items: string[]; selected: string[] }>()
defineEmits<{ toggle: [label: string] }>()
const choices = ref<HTMLElement>()

function scrollTags(event: WheelEvent) {
  if (event.ctrlKey || event.shiftKey || event.deltaX || !event.deltaY) return
  const rail = choices.value!
  const before = rail.scrollLeft
  rail.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : 1)
  // 滚到边界后继续滚动页面。
  if (rail.scrollLeft !== before) event.preventDefault()
}
watch(
  () => props.selected,
  (selected, previous) => {
    // 只在新增时露出目标，取消时保留手指所在的位置。
    if (selected.length > previous.length)
      revealChoice(choices.value!, props.items.indexOf(selected.at(-1)!))
  },
  { flush: 'post' },
)
</script>
<template>
  <div ref="choices" class="tags" role="group" aria-label="标签，可多选，匹配任一项" @wheel="scrollTags">
    <button
      class="tool-tag-choice"
      v-for="label in items"
      :key="label"
      :aria-pressed="selected.includes(label)"
      :aria-label="'# ' + label"
      :title="label"
      @click="$emit('toggle', label)"
    >
      <span>#{{ label }}</span>
    </button>
  </div>
</template>
<style scoped>
.tags {
  display: flex;
  position: relative;
  min-width: 0;
  gap: var(--tool-tag-gap);
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  padding-right: 14px;
  scroll-padding-inline: 14px;
  mask-image: linear-gradient(to right, #000 calc(100% - 14px), transparent);
}
.tags button {
  max-width: none;
  white-space: nowrap;
}
@media (min-width: 981px) {
  .tags {
    margin-right: 8px;
  }
}
@media (max-width: 980px) {
  .tags button {
    min-height: 44px;
  }
}
</style>
