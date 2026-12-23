<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watch } from 'vue'
import type { Resource } from '@panmi/shared'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
import SearchResultItem from './SearchResultItem.vue'
import { revealTitle } from '../composables/useSearchReturn'

const props = defineProps<{
  items: Resource[]
  highlight: RegExp | null
  viewed: Set<string>
  long: boolean
}>()
defineEmits<{ details: [id: string] }>()
const session = useSessionStore()
const site = useSiteStore()
const block = useTemplateRef('block')
const height = ref(0)

// 按页回收远离视口的复杂卡片。保留实测高度及可查找、可聚焦的标题，不估算双行标题高度。
watch([block, () => props.long, () => props.items], ([el, long], _, cleanup) => {
  height.value = 0
  if (!el || !long || typeof IntersectionObserver === 'undefined') return
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1]
      if (!el.isConnected || !entry.boundingClientRect.height) return
      const focused = el.contains(document.activeElement)
      if (!entry.isIntersecting) {
        if (!focused) height.value = entry.boundingClientRect.height
      } else if (height.value) {
        const id = focused && document.activeElement!.id
        height.value = 0
        if (id)
          nextTick(() => {
            // 横竖屏切换后，旧占位高度可能与实际换行高度不同。只在目标被遮挡时校正。
            const title = document.getElementById(id)
            if (!title) return
            title.focus({ preventScroll: true })
            revealTitle(title)
          })
      }
    },
    { rootMargin: '1200px 0px' },
  )
  observer.observe(el)
  cleanup(() => observer.disconnect())
})
</script>

<template>
  <div
    ref="block"
    class="result-page"
    :class="{ compact: height }"
    :style="height ? { height: height + 'px' } : undefined"
  >
    <template v-if="height">
      <button
        v-for="row in items"
        :key="row.id"
        type="button"
        class="result result-title detail"
        :id="'search-result-' + row.id"
        :data-resource="row.id"
        :aria-label="'查看详情 · ' + row.title"
        @click="$emit('details', row.id)"
      >
        {{ row.title }}
      </button>
    </template>
    <template v-else>
      <SearchResultItem
        v-for="row in items"
        :key="row.id"
        :resource="row"
        :highlight="highlight"
        :viewed="viewed.has(row.id)"
        :drive="site.driveLabel(row.type)"
        :unlocked="!!session.user && (row.isUnlocked || session.unlocked.has(row.id))"
        @details="$emit('details', $event)"
      />
    </template>
  </div>
</template>
