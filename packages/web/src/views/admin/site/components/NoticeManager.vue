<script setup lang="ts">
import { shallowRef, ref } from 'vue'
import { adminNotices, type AdminNotice } from '@/api/admin/site'
import { formatDateTime } from '@/utils/format'
import { useRecords } from '@/modules/records/useRecords'
import PageStatus from '@/modules/admin/PageStatus.vue'
import NoticeEditor from './NoticeEditor.vue'
const { rows, cursor, error, loading, next, reset } = useRecords(adminNotices)
const editing = shallowRef<{ entry?: AdminNotice }>()
const notice = ref('')
function reload(text: string) {
  editing.value = undefined
  notice.value = text
  reset()
}
</script>
<template>
  <section class="admin-sheet">
    <div class="admin-row">
      <h2>站点公告</h2>
      <button class="quiet" @click="editing = {}">新增公告</button>
    </div>
    <p class="hint">公告独立保存，发布或下线不会提交站点草稿。</p>
    <p role="status">{{ notice }}</p>
    <article v-for="row in rows" :key="row.id" class="admin-row admin-entry">
      <div class="record-info">
        <strong>{{ row.title }}</strong>
        <small>
          {{ row.published ? '已发布' : row.publishedAt ? '已下线' : '草稿' }}
          <template v-if="row.publishedAt">· 首发于 {{ formatDateTime(row.publishedAt) }}</template>
        </small>
        <details>
          <summary>查看正文</summary>
          <p>{{ row.body }}</p>
        </details>
      </div>
      <button @click="editing = { entry: row }">编辑公告</button>
    </article>
    <PageStatus :cursor :error :loading :empty="!rows.length" @next="next" />
    <NoticeEditor v-if="editing" :entry="editing.entry" @close="editing = undefined" @reload="reload" />
  </section>
</template>
<style scoped>
details p {
  white-space: pre-wrap;
}
</style>
