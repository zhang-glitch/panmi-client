<script setup lang="ts">
import { ref } from 'vue'
import { deleteSubmission, getSubmissions, type Submission } from '@/api/account'
import { errorMessage } from '@/api/http'
import { formatDate } from '@/utils/format'
import { useRecords } from './useRecords'
import RecordFooter from './RecordFooter.vue'
import SubmissionDialog from './SubmissionDialog.vue'
const { rows, loading, error, cursor, next, reset } = useRecords(getSubmissions)
const labels = { pending: '待审核', approved: '已通过', rejected: '已拒绝' }
const editing = ref<Submission>()
const deleting = ref(false)
const failure = ref('')
async function remove(entry: Submission) {
  if (!window.confirm('确认删除这条投稿？')) return
  deleting.value = true
  failure.value = ''
  try {
    await deleteSubmission(entry)
    rows.value = rows.value.filter((item) => item.id !== entry.id)
  } catch (e) {
    failure.value = errorMessage(e)
  } finally {
    deleting.value = false
  }
}
function saved() {
  editing.value = undefined
  reset()
}
</script>
<template>
  <p role="alert" v-if="failure">{{ failure }}</p>
  <article class="account-row submission" v-for="entry in rows" :key="entry.id">
    <div>
      <strong>{{ (entry.candidate ?? entry.approved)?.name }}</strong>
      <small>
        {{ formatDate(entry.createdAt) }} · {{ labels[entry.status] }} ·
        {{ entry.visible ? '展示中' : '未展示' }}
      </small>
      <small v-if="entry.reason">{{ entry.reason }}</small>
      <small v-if="entry.hiddenReason">{{ entry.hiddenReason }}</small>
    </div>
    <button class="link" :disabled="deleting" @click="editing = entry">编辑</button>
    <button :disabled="deleting" @click="remove(entry)">删除</button>
  </article>
  <RecordFooter :loading :error :cursor :empty="!rows.length" @next="next">
    还没有提交工具
    <RouterLink class="link" to="/tools">去工具库</RouterLink>
  </RecordFooter>
  <SubmissionDialog v-if="editing" :entry="editing" @saved="saved" @close="editing = undefined" />
</template>
