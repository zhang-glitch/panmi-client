<script setup lang="ts" generic="T extends string">
defineProps<{ options: { value: T; label: string; count?: number; dirty?: boolean }[] }>()
const model = defineModel<T>({ required: true })
</script>
<template>
  <div class="source-segments" role="group">
    <button
      v-for="item in options"
      :key="item.value"
      type="button"
      :aria-pressed="model === item.value"
      @click="model = item.value"
    >
      {{ item.label }}
      <span v-if="item.count !== undefined">{{ item.count }}</span>
      <i v-if="item.dirty" aria-label="未保存" role="img" />
    </button>
  </div>
</template>
<style scoped>
.source-segments {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  background: var(--bg);
  padding: 4px;
  border-radius: 12px;
  width: fit-content;
  max-width: 100%;
}
.source-segments button[aria-pressed] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--action-icon-gap);
  min-height: var(--action-height);
  padding: 0 15px;
  color: var(--secondary);
  border-radius: 9px;
  white-space: nowrap;
  position: relative;
}
.source-segments button[aria-pressed='true'] {
  background: var(--surface);
  color: var(--accent);
  box-shadow: var(--soft);
  font-weight: 600;
}
.source-segments span {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.source-segments i {
  position: absolute;
  top: 4px;
  right: 3px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #e77936;
}
@media (max-width: 550px) {
  .source-segments {
    width: 100%;
  }
  .source-segments button[aria-pressed] {
    flex: 1;
    gap: var(--action-tight-gap);
    font-size: var(--action-font-compact);
    padding: 0 6px;
  }
  .source-segments:has(button:nth-child(4) span) button {
    flex-basis: 40%;
  }
}
</style>
