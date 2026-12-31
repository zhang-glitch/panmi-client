<script setup lang="ts">
import PageTail from '@/modules/records/PageTail.vue'
import EmptyState from '@/components/EmptyState.vue'
import BrandLoading from '@/components/BrandLoading.vue'
defineProps<{
  loading: boolean
  error: string
  cursor: string
  empty: boolean
  title?: string
  icon?: string
}>()
const emit = defineEmits<{ next: [] }>()
</script>
<template>
  <div class="record-footer" :class="{ 'initial-load': loading && empty && !cursor }">
    <BrandLoading v-if="loading && empty && !cursor" fill />
    <EmptyState v-else-if="empty && !cursor && !error && !loading" :title :icon><slot /></EmptyState>
    <PageTail v-else :cursor :loading :error @next="emit('next')" />
  </div>
</template>
