<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
const state = useSection('rules')
const { value } = state
</script>
<template>
  <ConfigPanel title="积分规则" :state>
    <div v-if="value" class="admin-grid rules">
      <label>
        <span class="required-label">每日签到奖励</span>
        <AppInput type="number" min="0" max="1000" required v-model.number="value.rules.signin" />
      </label>
      <label>
        <span class="required-label">工具采纳奖励</span>
        <AppInput type="number" min="0" max="1000" required v-model.number="value.rules.toolApproved" />
      </label>
      <label>
        <span class="required-label">查看详情消耗</span>
        <AppInput
          type="number"
          min="0"
          max="1000"
          required
          v-model.number="value.rules.detailUnlockCost"
        />
      </label>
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
