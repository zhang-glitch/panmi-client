<script setup lang="ts">
import StatusDot from '@/components/StatusDot.vue'
import AppIcon from '@/components/AppIcon.vue'
import type { Code } from '@/api/admin/codes'
import { status } from '../code'
defineProps<{ row: Code }>()
</script>
<template>
  <div class="code-summary">
    <AppIcon name="codes" :size="22" />
    <strong>{{ row.maskedCode }}</strong>
    <StatusDot class="record-status" :type="status(row) === '可领取' ? 'success' : 'default'">
      {{ status(row) }}
    </StatusDot>
    <span class="amount">{{ row.points }} 积分 / 次</span>
  </div>
</template>
<style scoped>
.code-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 9px;
  font-size: 14px;
}
.code-summary svg {
  color: var(--accent);
}
.code-summary strong {
  font:
    600 16px/1.4 Consolas,
    monospace;
}
.amount {
  margin-left: auto;
  color: var(--secondary);
}
</style>
