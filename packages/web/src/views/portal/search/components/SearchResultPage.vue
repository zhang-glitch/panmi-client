<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watch } from 'vue'
import type { Resource } from '@panmi/shared'
import { useSiteStore } from '@/stores/site'
import SearchResultItem from './SearchResultItem.vue'
import { revealTitle } from '../composables/useSearchReturn'
import { nearViewport, registerBlock, rootMargin } from '@/modules/records/useVirtualLayout'

const props = defineProps<{
  items: Resource[]
  highlight: RegExp | null
  viewed: Set<string>
  long: boolean
  layout?: number
}>()
defineEmits<{ details: [id: string] }>()
const site = useSiteStore()
const block = useTemplateRef('block')
const height = ref(0)

// 按页回收远离视口的复杂卡片。保留实测高度及可查找、可聚焦的标题，不估算双行标题高度。
watch([block, () => props.long, () => props.items, () => props.layout], ([el, long], _, cleanup) => {
  height.value = 0
  if (!el || !long || typeof IntersectionObserver === 'undefined') return
  function restore() {
    if (!height.value || !el?.isConnected) return
    const id = el.contains(document.activeElement) && document.activeElement!.id
    height.value = 0
    if (id)
      nextTick(() => {
        const title = document.getElementById(id)
        if (!title || !el.contains(title)) return
        title.focus({ preventScroll: true })
        revealTitle(title)
      })
  }
  const unregister = registerBlock(el.parentElement!, restore)
  let disposed = false
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1]
      if (disposed || !el.isConnected || !entry.boundingClientRect.height) return
      const rect = el.getBoundingClientRect()
      const near = rect.height ? nearViewport(rect) : entry.isIntersecting
      if (near) restore()
      else if (!el.contains(document.activeElement))
        height.value = rect.height || entry.boundingClientRect.height
    },
    { rootMargin },
  )
  observer.observe(el)
  cleanup(() => {
    disposed = true
    unregister()
    observer.disconnect()
  })
})
</script>

<template>
  <div
    ref="block"
    class="result-page"
    :class="{ compact: height }"
    :data-compact="height ? '' : undefined"
    :style="height ? { height: height + 'px' } : undefined"
  >
    <template v-if="height">
      <a
        v-for="row in items"
        :key="row.id"
        :href="'/resource/' + encodeURIComponent(row.id)"
        class="result result-title detail"
        :id="'search-result-' + row.id"
        :data-resource="row.id"
        :title="row.title"
        :aria-label="'查看详情 · ' + row.title"
        @click.exact.prevent="$emit('details', row.id)"
      >
        {{ row.title }}
      </a>
    </template>
    <template v-else>
      <SearchResultItem
        v-for="row in items"
        :key="row.id"
        :resource="row"
        :highlight="highlight"
        :viewed="viewed.has(row.id)"
        :drive="site.driveLabel(row.type)"
        @details="$emit('details', $event)"
      />
    </template>
  </div>
</template>
