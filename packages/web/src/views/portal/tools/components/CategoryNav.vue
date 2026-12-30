<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, onDeactivated, useTemplateRef, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { categoryIcon } from '@/modules/tools/categoryIcon'
import CategorySheet from './CategorySheet.vue'
import { revealChoice } from './revealChoice'
const props = defineProps<{
  items: { code: string; label: string; count?: number }[]
  selected: string
}>()
const emit = defineEmits<{ choose: [code: string] }>()
const list = useTemplateRef<HTMLDivElement>('list')
const expanded = ref(false)
const overflow = ref(false)
let observer: ResizeObserver
function measure() {
  if (window.innerWidth > 980) expanded.value = false
  // 按整行可用宽度判断，避免按钮出现后占宽导致反复切换。
  const rail = list.value!
  overflow.value = rail.scrollWidth > rail.parentElement!.clientWidth
  revealChoice(rail)
}
onDeactivated(() => {
  expanded.value = false
})
onMounted(() => {
  observer = new ResizeObserver(measure)
  // 展开按钮会改变列表宽度，监听外层可用空间，避免自身触发重复测量。
  observer.observe(list.value!.parentElement!)
  measure()
})
onBeforeUnmount(() => observer.disconnect())
watch(overflow, () => list.value && revealChoice(list.value), { flush: 'post' })
watch([() => props.items, () => props.selected, expanded], measure, { flush: 'post' })
function choose(code: string) {
  expanded.value = false
  emit('choose', code)
}
</script>
<template>
  <nav class="category-nav" aria-label="工具分类">
    <div class="category-list" ref="list">
      <button
        v-for="item in items"
        :key="item.code"
        class="chip"
        :aria-pressed="selected === item.code"
        :aria-label="item.label"
        :title="item.label"
        @click="choose(item.code)"
      >
        <AppIcon :name="categoryIcon(item.code) || 'tools'" :size="18" />
        <span>{{ item.label }}</span>
        <small v-if="item.count != null">{{ item.count }}</small>
      </button>
    </div>
    <button
      v-if="items.length > 1 && (overflow || expanded)"
      class="expand"
      aria-label="展开分类"
      aria-haspopup="dialog"
      :aria-expanded="expanded"
      @click="expanded = true"
    >
      <AppIcon name="down" :size="18" />
    </button>
    <CategorySheet v-if="expanded" :items :selected @close="expanded = false" @choose="choose" />
  </nav>
</template>
<style scoped>
.category-nav {
  display: block;
  position: sticky;
  top: 14px;
  align-self: start;
  padding: 9px;
  background: var(--surface);
  border: var(--edge);
  border-radius: 18px;
  box-shadow: var(--soft);
  min-width: 0;
}
.category-list {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow: auto;
  max-height: calc(100dvh - 46px);
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.category-list button {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: var(--action-gap);
  flex: none;
  min-height: max(42px, var(--action-height));
  width: 100%;
  padding: 0 12px;
  text-align: left;
  font-size: var(--action-font-size);
  line-height: 1.45;
  font-weight: 500;
  color: var(--secondary);
  border-radius: 11px;
}
.category-list svg {
  flex: none;
  color: var(--muted);
}
.category-list button:first-child {
  margin-bottom: 6px;
}
.category-list button:nth-child(2) {
  position: relative;
  margin-top: 6px;
}
.category-list button:nth-child(2)::before {
  content: '';
  position: absolute;
  top: -8px;
  left: 10px;
  right: 10px;
  border-top: var(--edge);
}
.category-list button span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.category-list small {
  margin-left: auto;
  font-size: 12px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  font-weight: 500;
}
.category-list button[aria-pressed='true'] {
  color: var(--accent);
  box-shadow: none;
  background: var(--tint);
  font-weight: 650;
}
.category-list button[aria-pressed='true'] :is(svg, small) {
  color: inherit;
}
@media (hover: hover) {
  .category-list button[aria-pressed='false']:hover,
  .expand:hover {
    background: var(--weak);
    color: var(--accent);
  }
}
.expand {
  display: none;
}
@media (max-width: 980px) {
  .category-nav {
    top: 58px;
    z-index: 4;
    display: flex;
    align-items: center;
    padding: 0 3px;
    border-radius: 14px;
    grid-row: 2;
  }
  .category-list {
    flex: 1;
    min-width: 0;
    gap: 2px;
    flex-direction: row;
    scrollbar-width: none;
    max-height: none;
    overflow-y: hidden;
    overscroll-behavior-y: auto;
    padding-right: 14px;
    mask-image: linear-gradient(to right, #000 calc(100% - 14px), transparent);
  }
  .category-list button {
    width: auto;
    max-width: 100%;
    position: relative;
    padding: 0 10px;
    font-size: var(--action-font-size);
    min-height: max(42px, var(--action-height));
  }
  .category-list button:first-child,
  .category-list button:nth-child(2) {
    margin: 0;
  }
  .category-list button:nth-child(2)::before,
  .category-list svg,
  .category-list small {
    display: none;
  }
  .category-list button[aria-pressed='true'] {
    background: transparent;
  }
  .category-list button[aria-pressed='true']::after {
    content: '';
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    width: 24px;
    height: 3px;
    bottom: 2px;
    border-radius: 4px;
    background: currentColor;
  }
  .expand {
    display: grid;
    place-items: center;
    flex: none;
    width: 40px;
    height: 40px;
    color: var(--accent);
    border-radius: 10px;
    position: relative;
  }
  .expand::before {
    content: '';
    position: absolute;
    left: 0;
    height: 20px;
    border-left: var(--edge);
  }
}
</style>
