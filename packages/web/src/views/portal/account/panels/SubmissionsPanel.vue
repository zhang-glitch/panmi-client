<script setup lang="ts">
import { watch } from 'vue'
import ActionButton from '@/components/ActionButton.vue'
import { useSiteStore } from '@/stores/site'
import type { Submission } from '@/api/tools'
import { formatDate } from '@/utils/format'
import { useSubmissions } from '../composables/useSubmissions'
import RecordFooter from '../components/RecordFooter.vue'
import SubmissionDialog from '@/modules/tools/SubmissionDialog.vue'
const {
  rows,
  loading,
  replacing,
  error,
  cursor,
  next,
  refilter,
  editing,
  deleting,
  failure,
  remove,
  saved,
} = useSubmissions()
const site = useSiteStore()
function category(entry: Submission) {
  const code = (entry.candidate ?? entry.approved)?.category
  return site.config?.tools.categories.find((item) => item.code === code)?.label || code
}
const labels = { pending: '待审核', approved: '已通过', rejected: '已拒绝' }
const props = defineProps<{ revision?: number }>()
watch(() => props.revision, refilter)
</script>
<template>
  <p role="alert" v-if="failure">{{ failure }}</p>
  <article class="account-row submission" :inert="replacing" v-for="entry in rows" :key="entry.id">
    <div>
      <strong>{{ (entry.candidate ?? entry.approved)?.name }}</strong>
      <small>
        {{ formatDate(entry.createdAt) }} · {{ category(entry) }} · {{ labels[entry.status] }} ·
        {{ entry.visible ? '展示中' : entry.hiddenReason ? '已隐藏' : '未展示' }}
      </small>
      <small v-if="entry.reason">{{ entry.reason }}</small>
      <small v-if="entry.hiddenReason">{{ entry.hiddenReason }}</small>
    </div>
    <button class="link" :disabled="!!deleting" @click="editing = entry">编辑</button>
    <ActionButton
      class="remove-submission"
      :busy="deleting === entry.id"
      :disabled="!!deleting"
      @click="remove(entry)"
    >
      删除
    </ActionButton>
  </article>
  <RecordFooter title="还没有提交工具" :loading :error :cursor :empty="!rows.length" @next="next">
    <RouterLink class="link" to="/tools">去工具库</RouterLink>
  </RecordFooter>
  <SubmissionDialog v-if="editing" :entry="editing" @saved="saved" @close="editing = undefined" />
</template>
<style scoped>
.remove-submission {
  color: var(--error);
}
.submission button {
  padding-inline: 9px;
  border-radius: 9px;
}
.submission button:hover {
  background: var(--weak);
}
@media (max-width: 560px) {
  .submission {
    display: grid;
    grid-template-columns: 1fr auto auto;
    gap: 4px;
  }
  .submission > div {
    grid-column: 1/-1;
  }
  .submission .link {
    grid-column: 2;
  }
}
</style>
