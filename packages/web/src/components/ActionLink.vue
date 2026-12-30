<script setup lang="ts">
import ActionButton from './ActionButton.vue'
// 轻量操作保留原生按钮语义。导航直接用 a 或 RouterLink。
defineProps<{ danger?: boolean; busy?: boolean; disabled?: boolean; busyText?: string }>()
</script>
<template>
  <ActionButton :busy :disabled :busy-text type="button" class="row-action" :class="{ danger }">
    <slot />
  </ActionButton>
</template>
