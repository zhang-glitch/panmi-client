<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
const state = useSection('rules')
const { value } = state
const labels = { signin: '每日签到奖励', toolApproved: '工具采纳奖励', detailUnlockCost: '查看详情消耗' }
</script>
<template>
  <ConfigPanel :state>
    <template v-if="value">
      <h2>积分规则</h2>
      <div class="admin-grid">
        <label v-for="(label, key) in labels" :key="key">
          {{ label }}
          <AppInput type="number" min="0" max="1000" required v-model.number="value.rules[key]" />
        </label>
      </div>
      <p class="hint">每项可设 0–1000 积分。调整仅影响之后的操作。</p>
    </template>
  </ConfigPanel>
</template>
