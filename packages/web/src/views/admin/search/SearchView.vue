<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
import WordList from '@/modules/admin/config/WordList.vue'
const state = useSection('search')
const { value } = state
</script>
<template>
  <ConfigPanel :state>
    <template v-if="value">
      <h2>搜索行为</h2>
      <div class="admin-grid">
        <label>
          搜索窗口（毫秒）
          <AppInput
            type="number"
            required
            min="1000"
            max="30000"
            v-model.number="value.search.windowMs"
          />
          <small>1000–30000 毫秒</small>
        </label>
        <label>
          重复搜索缓存（秒）
          <AppInput type="number" required min="0" max="86400" v-model.number="value.search.cacheTTL" />
          <small>0–86400 秒，填 0 关闭缓存</small>
        </label>
        <WordList label="关键词黑名单" v-model="value.search.keywordBlacklist" />
        <WordList label="关键词白名单" v-model="value.search.keywordWhitelist" />
      </div>
      <p class="hint">黑名单优先。白名单有内容时，搜索词至少命中其中一项。</p>
    </template>
  </ConfigPanel>
</template>
