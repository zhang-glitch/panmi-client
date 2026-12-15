<script setup lang="ts">
import type { Source } from '@/api/admin/config'
const { plugin } = defineProps<{ plugin: Source }>()
const tokens = { cookie: 'env:PANMI_PLUGIN_AIPAN_COOKIE', proxy: 'env:PANMI_PLUGIN_AIPAN_PROXY' }
const fields = { page: '页码', per_page: '每页数量', order: '方向', order_by: '排序依据' }
function update(name: string, value: string) {
  const options = (plugin.options ??= {})
  if (value) options[name] = value
  else delete options[name]
}
</script>
<template>
  <details class="grow">
    <summary>参数</summary>
    <template v-if="plugin.id === 'aipan'">
      <small>仅引用服务器环境变量，原有掩码保留，选择移除才清除。</small>
      <label v-for="(token, key) in tokens" :key="key">
        {{ key }}
        <select
          :value="plugin.options?.[key]"
          @change="update(key, ($event.target as HTMLSelectElement).value)"
        >
          <option value="">移除</option>
          <option v-if="plugin.options?.[key] === '***'" value="***">保留原值</option>
          <option :value="token">使用环境引用</option>
        </select>
      </label>
    </template>
    <template v-else>
      <label v-for="(title, key) in fields" :key="key">
        {{ title }}
        <select
          v-if="key === 'order' || key === 'order_by'"
          :value="plugin.options?.[key]"
          @change="update(key, ($event.target as HTMLSelectElement).value)"
        >
          <option value="">默认</option>
          <option
            v-for="item in key === 'order'
              ? ['asc', 'desc']
              : ['date', 'modified', 'relevance', 'title']"
            :key="item"
          >
            {{ item }}
          </option>
        </select>
        <input
          v-else
          type="number"
          min="1"
          :max="key === 'page' ? 1000 : 100"
          :value="plugin.options?.[key]"
          @input="update(key, ($event.target as HTMLInputElement).value)"
        />
      </label>
    </template>
  </details>
</template>
