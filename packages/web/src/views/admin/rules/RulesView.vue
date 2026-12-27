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
        <AppInput :id type="number" min="0" max="1000" required v-model.number="value.rules.signin" />
      </GuidedField>
      <GuidedField topic="rules" label="工具采纳奖励" required v-slot="{ id }">
        <AppInput
          :id
          type="number"
          min="0"
          max="1000"
          required
          v-model.number="value.rules.toolApproved"
        />
      </GuidedField>
      <GuidedField topic="rules" label="查看详情消耗" required v-slot="{ id }">
        <AppInput
          :id
          type="number"
          min="0"
          max="1000"
          required
          v-model.number="value.rules.detailUnlockCost"
        />
      </GuidedField>
    </div>
    <p class="hint">
      每项可设 0–1000
      积分，调整仅影响之后的操作。管理员和超级管理员解锁资源不扣积分，投稿不参与采纳奖励。
    </p>
  </ConfigPanel>
</template>

<style scoped>
@media (min-width: 761px) {
  .admin-sheet .admin-grid.rules {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
