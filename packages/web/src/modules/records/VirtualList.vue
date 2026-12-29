<script setup lang="ts" generic="T extends { id: string }">
import { computed, onBeforeUnmount, useTemplateRef } from 'vue'
import { useVirtualLayout } from './useVirtualLayout'
import VirtualBlock, { createBlockObserver } from './VirtualBlock.vue'

const props = defineProps<{ items: T[]; cards?: boolean }>()
defineSlots<{ default(props: { batch: T[] }): unknown }>()
// 六张卡片在 1、2、3 列下都能排成整行，限制单次快速滑动的挂载开销。
const size = props.cards ? 6 : 16
const observer = createBlockObserver()
const root = useTemplateRef<HTMLDivElement>('root')
const long = computed(() => props.items.length > 36)
const layout = useVirtualLayout(root, () => long.value)
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div ref="root" class="virtual-list" :class="{ grid: cards }" :data-count="items.length">
    <VirtualBlock
      v-for="n in Math.ceil(items.length / size)"
      :key="n"
      :data-start="(n - 1) * size"
      :class="{ grid: cards }"
      :observer="long ? observer : undefined"
      :layout
      :first="items[(n - 1) * size]"
      :last="items[Math.min(n * size, items.length) - 1]"
    >
      <slot :batch="items.slice((n - 1) * size, n * size)" />
    </VirtualBlock>
  </div>
</template>

<style scoped>
.grid > .virtual-block {
  grid-column: 1 / -1;
  grid-template-columns: inherit;
  gap: inherit;
  min-width: 0;
}
.virtual-block[data-compact] {
  overflow-anchor: none;
}
</style>
