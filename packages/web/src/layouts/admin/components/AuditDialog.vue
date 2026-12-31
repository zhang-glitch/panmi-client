<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { formatDateTime } from '@/utils/format'
import AppSelect from '@/components/AppSelect.vue'
import { ref } from 'vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import { audit } from '@/api/admin/config'
import { useRecords } from '@/modules/records/useRecords'
import PageStatus from '@/modules/admin/PageStatus.vue'
defineEmits<{ close: [] }>()
const key = ref('')
const categories: Record<string, string> = {
  '': '全部',
  search_config: '来源与搜索',
  tool_config: '工具与榜单',
  points_config: '积分规则',
  site_config: '站点内容',
  rate_limit_config: '接口限流',
}
const actions: Record<string, string> = {
  saveConfig: '保存配置',
  syncCatalog: '同步目录',
  rollbackCatalog: '回退目录',
  githubContent: '维护榜单内容',
}

const { rows, reset, error, loading, cursor, paged, next } = useRecords((cursor, signal) =>
  audit(cursor, signal, key.value),
)
</script>
<template>
  <FormDialog class="audit-dialog" title="改动记录" @close="$emit('close')">
    <AppSelect v-model="key" aria-label="记录类型" @change="reset" :options="categories" />
    <details v-for="row in rows" :key="row.id">
      <summary>
        <strong :title="categories[row.key] || row.key">{{ categories[row.key] || row.key }}</strong>
        <span :title="actions[row.action] || row.action">{{ actions[row.action] || row.action }}</span>
        <time :datetime="row.createdAt">{{ formatDateTime(row.createdAt) }}</time>
        <AppIcon name="down" :size="16" />
      </summary>
      <p>操作人 ID · {{ row.adminId }}</p>
      <p v-if="row.reason">{{ row.reason }}</p>
      <div class="change-set">
        <section>
          <h3>改动前</h3>
          <pre tabindex="0">{{ row.before }}</pre>
        </section>
        <section>
          <h3>改动后</h3>
          <pre tabindex="0">{{ row.after }}</pre>
        </section>
      </div>
    </details>
    <PageStatus :empty="!rows.length" :loading :error :cursor :paged @next="next" />
  </FormDialog>
</template>
<style scoped>
@media (min-width: 769px) {
  .audit-dialog {
    width: min(820px, 92vw);
  }
}
details {
  margin-top: 0;
  border-top: var(--edge);
  font-size: 14px;
}
details:first-of-type {
  margin-top: 16px;
}
summary {
  display: grid;
  grid-template-columns: fit-content(40%) minmax(0, 1fr) auto 16px;
  align-items: center;
  gap: 10px;
  min-height: 56px;
  list-style: none;
  cursor: pointer;
}
summary:hover strong {
  color: var(--accent);
}
details:not([open]) summary :is(strong, span) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
details[open] summary :is(strong, span) {
  overflow-wrap: anywhere;
}
summary span,
time,
p {
  font-size: 13px;
  color: var(--muted);
}
details[open] summary svg {
  transform: rotate(180deg);
}
.change-set {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 14px 0;
}
section {
  border-radius: 12px;
  padding: 12px;
  background: var(--bg);
}
h3 {
  font-size: 14px;
}
section pre {
  margin: 8px 0 0;
  max-height: 230px;
  font:
    13px/1.6 Consolas,
    monospace;
}
@media (max-width: 600px) {
  summary {
    grid-template-columns: fit-content(45%) minmax(0, 1fr) auto;
    padding: 12px 0;
    gap: 3px 10px;
  }
  time {
    grid-area: 2/1/3/3;
  }
  summary svg {
    grid-area: 1/3/3/4;
  }
  .change-set {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
