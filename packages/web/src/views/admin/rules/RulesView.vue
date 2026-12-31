<script setup lang="ts">
import GuidedField from '@/modules/admin/config/GuidedField.vue'
import AppInput from '@/components/AppInput.vue'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
const state = useSection('rules')
const { value } = state
</script>
<template>
  <ConfigPanel title="积分规则" :state>
    <div v-if="value" class="admin-grid rules">
      <GuidedField topic="rules" label="每日签到奖励" required v-slot="{ id }">
        <small>同一账号每天首次签到时发放</small>
        <div class="amount">
          <AppInput :id type="number" min="0" max="1000" required v-model.number="value.rules.signin" />
          <span>积分</span>
        </div>
      </GuidedField>
      <GuidedField topic="rules" label="工具采纳奖励" required v-slot="{ id }">
        <small>普通用户首次投稿被采纳时发放</small>
        <div class="amount">
          <AppInput
            :id
            type="number"
            min="0"
            max="1000"
            required
            v-model.number="value.rules.toolApproved"
          />
          <span>积分</span>
        </div>
      </GuidedField>
      <GuidedField topic="rules" label="查看详情消耗" required v-slot="{ id }">
        <small>同一账号再次查看不扣积分</small>
        <div class="amount">
          <AppInput
            :id
            type="number"
            min="0"
            max="1000"
            required
            v-model.number="value.rules.detailUnlockCost"
          />
          <span>积分</span>
        </div>
      </GuidedField>
    </div>
    <p class="hint">可设 0–1000 积分，保存后只对新操作生效。</p>
  </ConfigPanel>
</template>

<style scoped>
.admin-sheet .admin-grid.rules {
  grid-template-columns: minmax(0, 1fr);
  gap: 0;
  margin: 0;
}
.rules :deep(.guided-field) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(120px, 25%);
  grid-template-rows: auto auto;
  gap: 3px 12px;
  align-items: center;
  padding: 18px 0;
  border-bottom: var(--edge);
}
.rules :deep(.guided-field:first-child) {
  padding-top: 0;
}
.rules small {
  grid-column: 1;
  color: var(--muted);
  line-height: 1.55;
}
.amount {
  grid-column: 2;
  grid-row: 1 / span 2;
  position: relative;
  min-width: 0;
}
.amount :deep(input) {
  font-weight: 600;
  padding-right: 42px;
  font-variant-numeric: tabular-nums;
}
.amount > span {
  position: absolute;
  right: 14px;
  top: calc(var(--control-height) / 2);
  transform: translateY(-50%);
  pointer-events: none;
  color: var(--muted);
  font-size: 13px;
}
.rules + .hint {
  margin: 4px 0 0;
}
@media (max-width: 720px) {
  .rules :deep(.guided-field) {
    padding-block: 10px;
  }
}
@media (max-width: 359px) {
  .amount {
    grid-column: 1;
    grid-row: auto;
  }

  .rules :deep(.guided-field) {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
    padding-block: 12px;
  }
}
@media (min-width: 360px) and (max-width: 720px) {
  .rules :deep(.guided-field) {
    grid-template-columns: minmax(0, 1fr) 106px;
    gap: 4px 8px;
  }
  .amount {
    grid-row: 1;
  }
  .rules small {
    grid-column: 1 / -1;
  }
}
</style>
