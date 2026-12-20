<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import AppSelect from '@/components/AppSelect.vue'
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
        <AppSelect
          :model-value="plugin.options?.[key] ?? ''"
          @change="update(key, String($event))"
          :aria-label="key"
          :options="
            plugin.options?.[key] === '***'
              ? { '': '移除', '***': '保留原值', [token]: '使用环境引用' }
              : { '': '移除', [token]: '使用环境引用' }
          "
        />
      </label>
    </template>
    <template v-else>
      <label v-for="(title, key) in fields" :key="key">
        {{ title }}
        <AppSelect
          v-if="key === 'order' || key === 'order_by'"
          :model-value="plugin.options?.[key] ?? ''"
          @change="update(key, String($event))"
          :aria-label="title"
          :options="[
            { value: '', label: '默认' },
            ...(key === 'order' ? ['asc', 'desc'] : ['date', 'modified', 'relevance', 'title']).map(
              (value) => ({ value, label: value }),
            ),
          ]"
        />
        <AppInput
          v-else
          type="number"
          min="1"
          :max="key === 'page' ? 1000 : 100"
          :model-value="plugin.options?.[key]"
          @input="update(key, $event)"
        />
      </label>
    </template>
  </details>
</template>
