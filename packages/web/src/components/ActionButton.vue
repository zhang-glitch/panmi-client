<script setup lang="ts">
import BrandLoading from './BrandLoading.vue'
defineProps<{ busy?: boolean; disabled?: boolean }>()
</script>
<template>
  <button :disabled="disabled || busy" :aria-busy="busy" class="action-button">
    <slot v-if="!busy" />
    <span v-else class="pending"><slot /></span>
    <BrandLoading v-if="busy" aria-hidden="true" compact icon-only />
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
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
}
</style>
