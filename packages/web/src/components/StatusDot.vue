<script setup lang="ts">
// 业务文案保留在使用者一侧，圆点仅作辅助，读屏与高对比度模式仍可读到状态。
defineProps<{ type: 'success' | 'processing' | 'warning' | 'error' | 'default' }>()
</script>
<template>
  <span class="status-dot" :data-tone="type"><slot /></span>
</template>
<style scoped>
.status-dot {
  display: inline-flex;
  align-items: center;
  gap: var(--status-gap);
  font-size: var(--status-font-size);
  font-weight: 400;
  line-height: 1.5;
  color: var(--status-text);
}
.status-dot::before {
  content: '';
  flex: none;
  width: var(--status-dot-size);
  height: var(--status-dot-size);
  border-radius: 50%;
  background: var(--dot-color, var(--status-default));
}
[data-tone='success'] {
  --dot-color: var(--status-success);
}
[data-tone='processing'] {
  --dot-color: var(--status-processing);
}
[data-tone='warning'] {
  --dot-color: var(--status-warning);
}
[data-tone='error'] {
  --dot-color: var(--status-error);
}
</style>
