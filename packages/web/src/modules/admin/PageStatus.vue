<script setup lang="ts">
import EmptyState from '@/components/EmptyState.vue'
import BrandLoading from '@/components/BrandLoading.vue'
defineProps<{ loading: boolean; error: string; cursor: string; empty: boolean; emptyTitle?: string }>()
defineEmits<{ next: [] }>()
</script>
<template>
  <div v-if="loading || error || cursor || empty" class="page-status">
    <p v-if="error" role="alert">{{ error }}</p>
    <BrandLoading v-if="loading" :fill="empty && !cursor" />
    <button
      v-else-if="cursor || error"
      type="button"
      :class="error ? 'quiet' : 'link'"
      @click="$emit('next')"
    >
      {{ error ? '重试' : '加载更多' }}
    </button>
    <EmptyState v-else-if="empty" :title="emptyTitle || '暂无记录'"><slot /></EmptyState>
  </div>
</template>
