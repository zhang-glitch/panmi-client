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
</script>
<template>
  <section>
    <div class="admin-row">
      <p class="hint">公告独立保存，发布或下线不会提交站点草稿。</p>
      <button class="quiet" @click="editing = {}">新增公告</button>
    </div>
    <SuccessFeedback v-model="notice" />
    <article v-for="row in rows" :inert="replacing" :key="row.id" class="admin-row admin-entry">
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
