<script setup lang="ts">
import IconButton from '@/components/IconButton.vue'
import StatusDot from '@/components/StatusDot.vue'
import CreateAction from '@/modules/admin/CreateAction.vue'
import AppIcon from '@/components/AppIcon.vue'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import { shallowRef, ref, watch, watchEffect } from 'vue'
import { adminNotices, type AdminNotice } from '@/api/admin/site'
import { formatDateTime } from '@/utils/format'
import { useRecords } from '@/modules/records/useRecords'
import PageStatus from '@/modules/admin/PageStatus.vue'
import NoticeEditor from './NoticeEditor.vue'
const { rows, cursor, paged, replacing, error, loading, next, refilter } = useRecords(adminNotices)
const props = defineProps<{ configFailed: boolean }>()
// 主配置也失败时，只保留外层重试。已读到的公告仍可编辑，续页仍在公告区处理。
watch(
  () => props.configFailed,
  (failed) => {
    if (!failed && error.value && !rows.value.length) void next()
  },
)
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
function expandable(row: AdminNotice) {
  return row.body.length > 42 || row.body.includes('\n')
}
</script>
<template>
  <section class="site-list">
    <div class="site-toolbar">
      <CreateAction class="notice-add" @click="editing = {}">新增公告</CreateAction>
    </div>
    <SuccessFeedback v-model="notice" />
    <article v-for="row in rows" :inert="replacing" :key="row.id" class="notice-row">
      <component :is="expandable(row) ? 'details' : 'div'" class="notice-body">
        <component :is="expandable(row) ? 'summary' : 'div'" class="notice-summary">
          <span class="notice-title">
            <strong :title="row.title">{{ row.title }}</strong>
            <StatusDot class="publication" :type="row.published ? 'success' : 'default'">
              {{ label(row) }}
            </StatusDot>
            <time v-if="row.publishedAt" :datetime="row.publishedAt">
              {{ formatDateTime(row.publishedAt) }}
            </time>
          </span>
          <span class="notice-excerpt" :title="row.body">{{ row.body }}</span>
          <span v-if="expandable(row)" class="notice-toggle" aria-hidden="true">
            <AppIcon name="down" :size="17" />
          </span>
        </component>
        <p v-if="expandable(row)">{{ row.body }}</p>
      </component>
      <IconButton
        class="site-action"
        :aria-label="'编辑公告 ' + row.title"
        title="编辑公告"
        @click="editing = { entry: row }"
      >
        <AppIcon name="edit" :size="17" />
      </IconButton>
    </article>
    <PageStatus
      v-if="!configFailed || rows.length"
      :cursor
      :paged
      :error
      :loading
      :empty="!rows.length"
      @next="next"
    />
    <NoticeEditor v-if="editing" :entry="editing.entry" @close="editing = undefined" @reload="reload" />
  </section>
</template>
<style scoped>
.notice-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 4px;
  padding-block: 16px;
}
.notice-row + .notice-row {
  border-top: var(--edge);
}
.notice-row:last-of-type {
  padding-bottom: 0;
}
.notice-body {
  min-width: 0;
}
.notice-body .notice-summary {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 5px;
  list-style: none;
  color: var(--secondary);
  padding: 4px 40px 4px 0;
}
.notice-body summary::-webkit-details-marker {
  display: none;
}
.notice-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 14px;
}
.notice-title strong {
  font-size: 16px;
  color: var(--ink);
  overflow-wrap: anywhere;
}
.notice-body:not([open]) .notice-title strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.notice-body:not([open]) .notice-title {
  flex-wrap: nowrap;
}
.notice-title .publication,
.notice-title time {
  flex: none;
}
.notice-title time {
  margin-left: auto;
  color: var(--muted);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.notice-toggle {
  position: absolute;
  right: 0;
  top: 0;
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  color: var(--muted);
}
.notice-body[open] .notice-toggle svg {
  transform: rotate(180deg);
}
.notice-body[open] strong,
summary:hover strong,
summary:hover .notice-toggle {
  color: var(--accent);
}
@media (prefers-reduced-motion: no-preference) {
  .notice-toggle svg {
    transition: transform 0.2s;
  }
  .notice-title strong {
    transition: color 0.16s;
  }
}
.notice-excerpt {
  overflow-wrap: anywhere;
  line-height: 1.7;
}
.notice-body:not([open]) .notice-excerpt {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 48em;
}
.notice-body[open] .notice-excerpt {
  display: none;
}
.notice-body p {
  margin: 10px 0 4px;
  padding-left: 16px;
  border-left: 3px solid var(--line);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.85;
  font-size: 15px;
  max-width: 48em;
  color: var(--secondary);
}
@media (max-width: 640px) {
  .notice-body:not([open]) .notice-title {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-rows: auto 19px;
  }
  .notice-title {
    gap: 4px 9px;
  }
  .notice-title time {
    grid-column: 1 / -1;
    flex-basis: 100%;
    font-size: 12px;
  }
  .notice-body .notice-summary {
    padding-right: 0;
  }
  details .notice-title {
    padding-right: 36px;
  }
  .notice-body p {
    margin-right: -40px;
    padding-left: 12px;
  }
}
</style>
