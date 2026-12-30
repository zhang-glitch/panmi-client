<script setup lang="ts">
import ActionButton from './ActionButton.vue'
defineProps<{ danger?: boolean; busy?: boolean; disabled?: boolean; busyText?: string }>()
</script>
<template>
  <ActionButton :busy :disabled :busy-text type="button" class="icon-action" :class="{ danger }">
    <slot />
  </ActionButton>
</template>
