<script lang="ts">
import { nearViewport, registerBlock, rootMargin } from './useVirtualLayout'

const handlers = new WeakMap<Element, (entry: IntersectionObserverEntry) => void>()

export function createBlockObserver() {
  if (typeof IntersectionObserver === 'undefined') return
  return new IntersectionObserver(
    (entries) => {
      for (const entry of entries) handlers.get(entry.target)?.(entry)
    },
    { rootMargin },
  )
}
</script>

<script setup lang="ts">
import { ref, useTemplateRef, watch } from 'vue'

const props = defineProps<{
  observer?: IntersectionObserver
  layout: number
  count: number
}>()
const block = useTemplateRef<HTMLDivElement>('block')
const height = ref(0)

// 仅回收已完整排版、远离视口的块。焦点、弹窗和展开的投稿原因保留原节点。
function update(entry: IntersectionObserverEntry) {
  const el = block.value
  if (!el?.isConnected || entry.target !== el) return
  // 通知排队期间可能反向滑动、换筛选或续页，回收前按当前坐标与高度复核。
  const rect = el.getBoundingClientRect()
  if (!rect.height) return
  if (nearViewport(rect)) {
    height.value = 0
  } else if (
    !height.value &&
    !el.contains(document.activeElement) &&
    !el.querySelector('details[open], [aria-expanded="true"], [aria-haspopup="dialog"][data-open]')
  ) {
    height.value = rect.height
  }
}

// 删除或撤销收藏会移动后续各块的首尾记录。等占位块靠近视口再渲染最新内容，
// 只有列宽或条数变化（例如续页补齐末块）才需提前重新测量。
watch(
  [block, () => props.observer, () => props.layout, () => props.count],
  ([el, observer], _, cleanup) => {
    height.value = 0
    if (!el || !observer) return
    const unregister = registerBlock(el, () => (height.value = 0))
    handlers.set(el, update)
    observer.observe(el)
    cleanup(() => {
      unregister()
      observer.unobserve(el)
      handlers.delete(el)
    })
  },
)
</script>

<template>
  <div
    ref="block"
    class="virtual-block"
    :style="height ? { height: height + 'px' } : undefined"
    :data-compact="height ? '' : undefined"
  >
    <slot v-if="!height" />
  </div>
</template>
