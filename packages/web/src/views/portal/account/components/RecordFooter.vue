<script setup lang="ts">
import RetryNote from '@/components/RetryNote.vue'
import PageTail from '@/modules/records/PageTail.vue'
import EmptyState from '@/components/EmptyState.vue'
import BrandLoading from '@/components/BrandLoading.vue'
defineProps<{
  loading: boolean
  error: string
  cursor: string
  paged: boolean
  empty: boolean
  title?: string
  icon?: string
}>()
const emit = defineEmits<{ next: [] }>()
</script>
<template>
  <div
    v-if="empty || cursor || loading || error || paged"
    class="record-footer"
    :class="{ 'initial-load': (loading || !!error) && empty && !cursor }"
  >
    <BrandLoading v-if="loading && empty && !cursor" fill />
    <RetryNote v-else-if="empty && !cursor && error" :message="error" fill @retry="emit('next')" />
    <EmptyState v-else-if="empty && !cursor && !error && !loading" :title :icon><slot /></EmptyState>
    <PageTail v-else :cursor :loading :error @next="emit('next')" />
  </div>
</template>
