<script setup lang="ts">
import AppIcon from './AppIcon.vue'

defineProps<{ copied: boolean; size: number }>()
</script>
<template>
  <AppIcon :name="copied ? 'check' : 'copy'" :size :class="{ copied }" />
</template>
<style scoped>
.copied {
  color: var(--action-success);
  stroke-width: 2.4;
}
</style>
