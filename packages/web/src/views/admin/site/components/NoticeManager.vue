<script setup lang="ts">
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import { shallowRef, ref, watchEffect } from 'vue'
import { adminNotices, type AdminNotice } from '@/api/admin/site'
import { formatDateTime } from '@/utils/format'
import { useRecords } from '@/modules/records/useRecords'
import PageStatus from '@/modules/admin/PageStatus.vue'
import NoticeEditor from './NoticeEditor.vue'
const { rows, cursor, replacing, error, loading, next, refilter } = useRecords(adminNotices)
const emit = defineEmits<{ count: [value: string] }>()
watchEffect(() =>
  emit('count', loading.value || error.value ? '' : rows.value.length + (cursor.value ? '+ 条' : ' 条')),
)
const editing = shallowRef<{ entry?: AdminNotice }>()
const notice = ref('')
function reload(text: string) {
  editing.value = undefined
  notice.value = text
  refilter()
}
function label(row: AdminNotice) {
  return row.published ? '已发布' : row.publishedAt ? '已下线' : '草稿'
}
</script>
<template>
  <section>
    <div class="admin-row notice-toolbar">
      <p class="hint">公告独立保存，发布或下线不会提交站点草稿。</p>
      <button class="quiet notice-add" @click="editing = {}">新增公告</button>
    </div>
    <SuccessFeedback v-model="notice" />
    <article v-for="row in rows" :inert="replacing" :key="row.id" class="notice-card">
      <div class="notice-head">
        <div class="notice-title">
          <strong>{{ row.title }}</strong>
          <span class="record-status" :class="{ done: row.published }">{{ label(row) }}</span>
        </div>
        <button class="quiet" @click="editing = { entry: row }">编辑公告</button>
      </div>
      <details class="notice-body">
        <summary>
          <span class="notice-excerpt">{{ row.body }}</span>
          <span class="notice-toggle notice-open-label">查看正文</span>
          <span class="notice-toggle notice-close-label">收起正文</span>
        </summary>
        <p>{{ row.body }}</p>
      </details>
      <p v-if="row.publishedAt" class="notice-meta">首发于 {{ formatDateTime(row.publishedAt) }}</p>
    </article>
    <PageStatus :cursor :error :loading :empty="!rows.length" @next="next" />
    <NoticeEditor v-if="editing" :entry="editing.entry" @close="editing = undefined" @reload="reload" />
  </section>
</template>
<style scoped>
.notice-toolbar {
  margin-bottom: 12px;
}
.notice-add.quiet {
  background: var(--button);
  color: white;
  min-height: 38px;
  padding-inline: 15px;
}
.notice-card {
  border: var(--edge);
  border-radius: 12px;
  background: var(--weak);
  padding: 13px 16px;
  margin-bottom: 10px;
}
.notice-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px 14px;
  flex-wrap: wrap;
}
.notice-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
}
.notice-title strong {
  font-size: 15px;
  color: var(--ink);
  overflow-wrap: anywhere;
}
.notice-head button {
  min-height: 36px;
  padding-inline: 12px;
}
.notice-body {
  margin-top: 8px;
  color: var(--secondary);
}
.notice-body summary {
  list-style: none;
  display: flex;
  align-items: baseline;
  gap: 10px;
  cursor: pointer;
}
.notice-body summary::-webkit-details-marker {
  display: none;
}
.notice-excerpt {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-height: 1.6;
}
.notice-toggle {
  flex: none;
  color: var(--accent);
  font-size: 13px;
}
.notice-close-label {
  display: none;
}
.notice-body[open] .notice-excerpt,
.notice-body[open] .notice-open-label {
  display: none;
}
.notice-body[open] .notice-close-label {
  display: inline;
}
.notice-body p {
  white-space: pre-wrap;
  line-height: 1.7;
  margin: 8px 0 0;
  overflow-wrap: anywhere;
}
.notice-meta {
  color: var(--muted);
  font-size: 12px;
  margin: 8px 0 0;
}
</style>
