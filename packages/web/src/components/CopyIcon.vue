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
/* 实色按钮沿用高对比度的前景色，成功时不改变按钮底色。 */
:is(.primary, .solid) > .copied {
  color: inherit;
}
</style>
