<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
const fields = [
  { key: 'firstSeconds', label: '首屏等待时间（秒）', max: 30, hint: '0–30 秒，填 0 时有结果就展示' },
  { key: 'backgroundSeconds', label: '后台补齐时间（秒）', max: 30, hint: '0–30 秒，填 0 关闭后台补齐' },
  {
    key: 'cacheMinutes',
    label: '搜索缓存时间（分钟）',
    max: 1440,
    hint: '0–1440 分钟，填 0 关闭重复搜索缓存',
  },
] as const
const state = useSection('search')
const { value } = state
</script>
<template>
  <ConfigPanel title="搜索行为" :state>
    <h3>搜索与缓存</h3>
    <div v-if="value" class="admin-grid">
      <div v-for="field in fields" :key="field.key" class="setting">
        <div class="guided-heading">
          <label :for="field.key">
            <span class="required-label">{{ field.label }}</span>
          </label>
          <ConfigHelp topic="search" :term="field.label" />
        </div>
        <AppInput
          :id="field.key"
          type="number"
          required
          min="0"
          step="1"
          :max="field.max"
          v-model.number="value.search[field.key]"
        />
        <small>{{ field.hint }}</small>
      </div>
    </div>
    <p class="hint">保存后对新搜索生效。所有来源提前返回时，搜索会提前结束。</p>
  </ConfigPanel>
</template>
<style scoped>
.setting {
  display: grid;
  gap: 7px;
  min-width: 0;
}
.setting small {
  color: var(--muted);
}
@media (max-width: 720px) {
  .admin-sheet .admin-grid:has(.setting) {
    grid-template-columns: 1fr;
    gap: 8px;
    margin-block: 6px;
  }
  .setting {
    grid-template-columns: minmax(0, 1fr) 80px;
    align-items: center;
    gap: 6px;
  }
  .setting + .setting {
    border-top: var(--edge);
    padding-top: 8px;
  }
  .setting small {
    grid-column: 1/-1;
    line-height: 1.5;
  }
  .setting :deep(input) {
    text-align: center;
    font-weight: 600;
  }
}
@media (max-width: 359px) {
  .setting {
    grid-template-columns: 1fr;
  }
}
</style>
