<script setup lang="ts">
import AppIcon from './AppIcon.vue'
defineProps<{ title?: string; icon?: string; detail?: string }>()
</script>
<template>
  <div class="empty-state">
    <span class="empty-symbol" aria-hidden="true">
      <AppIcon :name="icon || 'search'" :size="25" />
      <AppIcon name="spark" :size="15" />
    </span>
    <h2 v-if="title">{{ title }}</h2>
    <p v-if="detail">{{ detail }}</p>
    <slot />
  </div>
</template>
<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  text-align: center;
  padding: 24px 12px;
  min-width: 0;
  font-size: 14px;
  line-height: 1.55;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.empty-symbol {
  display: grid;
  place-items: center;
  position: relative;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  color: var(--accent);
  background: var(--tint);
  margin-bottom: 6px;
}
.empty-symbol svg:last-child {
  position: absolute;
  right: 0;
  top: 1px;
  color: var(--teal);
}
.empty-state h2 {
  margin: 0;
  max-width: 32em;
  color: var(--ink);
  font-size: 16px;
}
.empty-state p {
  margin: 0;
  font-size: 14px;
}
</style>
