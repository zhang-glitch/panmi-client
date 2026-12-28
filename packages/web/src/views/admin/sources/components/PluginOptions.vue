<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import AppIcon from '@/components/AppIcon.vue'
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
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
  <details>
    <summary>
      插件参数
      <AppIcon name="down" :size="15" />
    </summary>
    <ConfigHelp
      topic="plugin"
      label="参数说明"
      :term="plugin.id === 'aipan' ? 'Cookie 与代理' : '页码与每页数量'"
    />
    <div class="fields" :class="{ references: plugin.id === 'aipan' }">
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
            :aria-label="title"
            min="1"
            :max="key === 'page' ? 1000 : 100"
            :model-value="plugin.options?.[key]"
            @input="update(key, $event)"
          />
        </label>
      </template>
    </div>
  </details>
</template>
<style scoped>
details {
  position: relative;
  font-size: 13px;
}
details > summary {
  display: flex;
  align-items: center;
  gap: 3px;
  width: fit-content;
  min-height: 36px;
  padding: 0;
  list-style: none;
}
summary::-webkit-details-marker {
  display: none;
}
details[open] > summary svg {
  transform: rotate(180deg);
}
details > :deep(button.config-help) {
  position: absolute;
  top: 0;
  left: 88px;
  height: 36px;
}
.fields {
  display: grid;
  align-items: start;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px 12px;
  margin: 4px 0;
  padding: 12px;
  border-radius: 10px;
  background: var(--weak);
}
.fields.references {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.fields small {
  margin: 0;
  grid-column: 1/-1;
  color: var(--secondary);
  font-size: 13px;
}
@container (max-width: 650px) {
  .fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    padding: 10px;
  }
  .fields.references {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
