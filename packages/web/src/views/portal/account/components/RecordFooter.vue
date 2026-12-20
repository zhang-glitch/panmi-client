<script setup lang="ts">
import EmptyState from '@/components/EmptyState.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { ref, watch } from 'vue'
defineProps<{ loading: boolean; error: string; cursor: string; empty: boolean; title?: string }>()
const emit = defineEmits<{ next: [] }>()
const more = ref<HTMLElement>()
// 使用按钮作为滚动触发点，键盘与不支持观察器的浏览器也能继续加载。
watch(more, (el, _, cleanup) => {
  if (!el || typeof IntersectionObserver === 'undefined') return
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) emit('next')
  })
  observer.observe(el)
  cleanup(() => observer.disconnect())
})
</script>
<template>
  <div class="record-footer" role="status">
    <template v-if="loading"><BrandLoading /></template>
    <template v-else-if="error">
      {{ error }}
      <button class="link" @click="emit('next')">重试</button>
    </template>
    <button v-else-if="cursor" ref="more" class="link" @click="emit('next')">加载更多</button>
    <EmptyState v-else-if="empty" :title><slot /></EmptyState>
  </div>
</template>
