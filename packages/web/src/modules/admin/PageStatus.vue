<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
defineProps<{ loading: boolean; error: string; cursor: string; empty: boolean }>()
defineEmits<{ next: [] }>()
</script>
<template>
  <div class="page-status">
    <p v-if="error" role="alert">{{ error }}</p>
    <span v-if="loading"><BrandLoading /></span>
    <button v-else-if="cursor || error" type="button" class="quiet" @click="$emit('next')">
      {{ error ? '重试' : '加载更多' }}
    </button>
    <span v-else-if="empty">暂无记录</span>
  </div>
</template>
