<script setup lang="ts">
import { useCopy } from '@/components/useCopy'
import AppIcon from '@/components/AppIcon.vue'
defineProps<{ code: string }>()
const { copied, copy, manual } = useCopy()
</script>
<template>
  <div class="receipt">
    <output aria-label="完整码值">{{ code }}</output>
    <button class="primary" :class="{ copied }" @click="copy(code)">
      <AppIcon :name="copied ? 'check' : 'copy'" :size="17" />
      {{ copied ? '已复制' : '复制兑换码' }}
    </button>
  </div>
  <p v-if="manual" role="status">请选中兑换码手动复制</p>
</template>
<style scoped>
.receipt {
  margin-top: 16px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
}
.receipt .primary {
  min-width: 132px;
  min-height: 46px;
  gap: var(--action-icon-gap);
  border-radius: 12px;
}
.receipt .copied {
  background: var(--tint);
  color: var(--accent);
}
.receipt output {
  padding: 12px 14px;
  color: var(--ink);
  background: var(--bg);
  border: 1px dashed color-mix(in srgb, var(--accent) 35%, var(--line));
  border-radius: 12px;
  letter-spacing: 0.025em;
  font:
    600 16px/1.5 Consolas,
    monospace;
  user-select: all;
  min-width: 0;
  overflow-wrap: anywhere;
}
@media (max-width: 540px) {
  .receipt {
    grid-template-columns: minmax(0, 1fr);
    text-align: center;
  }
}
</style>
