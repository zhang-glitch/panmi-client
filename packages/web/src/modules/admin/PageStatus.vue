<script setup lang="ts">
import EmptyState from '@/components/EmptyState.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import PageTail from '@/modules/records/PageTail.vue'
defineProps<{
  loading: boolean
  error: string
  cursor: string
  paged: boolean
  empty: boolean
  emptyTitle?: string
}>()
defineEmits<{ next: [] }>()
</script>
<template>
  <div v-if="empty || cursor || loading || error || paged" class="page-status">
    <BrandLoading v-if="loading && empty && !cursor" fill />
    <EmptyState v-else-if="empty && !cursor && !error && !loading" :title="emptyTitle || '暂无记录'">
      <slot />
    </EmptyState>
    <PageTail v-else :cursor :loading :error @next="$emit('next')" />
  </div>
</template>
