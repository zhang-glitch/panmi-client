<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
import WordList from '@/modules/admin/config/WordList.vue'
const state = useSection('search')
const { value } = state
</script>
<template>
  <ConfigPanel title="搜索行为" :state>
    <h3>搜索与缓存</h3>
    <div v-if="value" class="admin-grid">
      <div class="setting">
        <div class="guided-heading">
          <label for="window-ms"><span class="required-label">搜索窗口（毫秒）</span></label>
          <ConfigHelp topic="search" term="搜索窗口（毫秒）" />
        </div>
        <AppInput
          id="window-ms"
          type="number"
          required
          min="1000"
          max="30000"
          v-model.number="value.search.windowMs"
        />
        <small>1000–30000 毫秒</small>
      </div>
      <div class="setting">
        <div class="guided-heading">
          <label for="cache-seconds"><span class="required-label">重复搜索缓存（秒）</span></label>
          <ConfigHelp topic="search" term="重复搜索缓存（秒）" />
        </div>
        <AppInput
          id="cache-seconds"
          type="number"
          required
          min="0"
          max="86400"
          v-model.number="value.search.cacheTTL"
        />
        <small>0–86400 秒，填 0 关闭缓存</small>
      </div>
    </div>

    <h3>关键词过滤</h3>
    <div v-if="value" class="admin-grid">
      <WordList topic="search" label="关键词黑名单" v-model="value.search.keywordBlacklist" />
      <WordList topic="search" label="关键词白名单" v-model="value.search.keywordWhitelist" />
    </div>
    <p class="hint">黑名单优先。白名单有内容时，搜索词至少命中其中一项。</p>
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
</style>
