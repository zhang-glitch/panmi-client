<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import EmptyState from '@/components/EmptyState.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { ref } from 'vue'
import { useAutoPage } from '@/modules/records/useAutoPage'
defineProps<{
  loading: boolean
  error: string
  cursor: string
  empty: boolean
  title?: string
  icon?: string
}>()
const emit = defineEmits<{ next: [] }>()
const more = ref<HTMLElement>()
useAutoPage(more, () => emit('next'))
</script>
<template>
  <div
    class="record-footer"
    role="status"
    :class="{ 'initial-load': loading && empty && !cursor, paging: cursor }"
  >
    <template v-if="loading"><BrandLoading :compact="!!cursor" :fill="empty && !cursor" /></template>
    <div v-else-if="error" class="retry-note" role="alert">
      <span>{{ error }}</span>
      <button class="quiet" @click="emit('next')">
        <AppIcon name="retry" :size="16" />
        重试
      </button>
    </div>
    <button v-else-if="cursor" ref="more" class="link" @click="emit('next')">加载更多</button>
    <EmptyState v-else-if="empty" :title :icon><slot /></EmptyState>
  </div>
</template>
