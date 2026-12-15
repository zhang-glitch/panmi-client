<script setup lang="ts">
defineProps<{ loading: boolean; error: string; cursor: string; empty: boolean }>()
defineEmits<{ next: [] }>()
</script>
<template>
  <div class="page-status">
    <p v-if="error" role="alert">{{ error }}</p>
    <span v-if="loading">加载中…</span>
    <button v-else-if="cursor || error" type="button" class="quiet" @click="$emit('next')">
      {{ error ? '重试' : '加载更多' }}
    </button>
    <span v-else-if="empty">暂无记录</span>
  </div>
</template>
