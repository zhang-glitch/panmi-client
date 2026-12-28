<script setup lang="ts">
import BrandLoading from './BrandLoading.vue'
defineProps<{ busy?: boolean; disabled?: boolean; busyText?: string }>()
</script>
<template>
  <button :disabled="disabled || busy" :aria-busy="busy" class="action-button">
    <slot v-if="!busy" />
    <span v-else class="pending" :aria-hidden="!!busyText"><slot /></span>
    <BrandLoading v-if="busy" compact :icon-only="!busyText" :aria-hidden="!busyText">
      {{ busyText }}
    </BrandLoading>
  </button>
</template>
<style scoped>
.action-button {
  position: relative;
}
.action-button .pending {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: inherit;
  opacity: 0;
}
.action-button .brand-loading {
  position: absolute;
  white-space: nowrap;
  font-size: 13px;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
}
</style>
