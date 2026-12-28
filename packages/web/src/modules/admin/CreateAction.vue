<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
</script>
<template>
  <button type="button" class="primary create-action">
    <AppIcon name="plus" :size="16" />
    <slot />
  </button>
</template>
