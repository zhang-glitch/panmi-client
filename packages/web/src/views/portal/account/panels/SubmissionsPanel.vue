<script setup lang="ts">
import { watch } from 'vue'
import ActionButton from '@/components/ActionButton.vue'
import { useSiteStore } from '@/stores/site'
import AppIcon from '@/components/AppIcon.vue'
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
function statusLabel(entry: Submission) {
  if (entry.status === 'approved') return entry.visible ? '已发布' : '未展示'
  return entry.status === 'pending' ? '待审核' : '已拒绝'
}
const props = defineProps<{ revision?: number; embedded?: boolean }>()
watch(() => props.revision, refilter)
</script>
<template>
  <p role="alert" v-if="failure">{{ failure }}</p>
  <div v-if="rows.length" class="record-list">
    <article class="account-row submission" :inert="replacing" v-for="entry in rows" :key="entry.id">
      <span class="record-icon" aria-hidden="true"><AppIcon name="tools" :size="20" /></span>
      <div>
        <div class="submission-heading">
          <strong>{{ (entry.candidate ?? entry.approved)?.name }}</strong>
          <span class="status" :data-status="entry.status" :class="{ offline: !entry.visible }">
            {{ statusLabel(entry) }}
          </span>
        </div>
        <small>
          {{ formatDate(entry.createdAt) }} · {{ category(entry) }}
          <template v-if="entry.visible && entry.status !== 'approved'">· 原版本展示中</template>
        </small>
        <small class="reason" v-if="entry.reason">退回原因 · {{ entry.reason }}</small>
        <small class="reason" v-if="entry.hiddenReason">隐藏原因 · {{ entry.hiddenReason }}</small>
      </div>
      <button class="link" :disabled="!!deleting" @click="editing = entry">
        <AppIcon name="edit" :size="15" />
        编辑
      </button>
      <ActionButton
        class="remove-submission"
        :busy="deleting === entry.id"
        :disabled="!!deleting"
        @click="remove(entry)"
      >
        <AppIcon name="trash" :size="15" />
        删除
      </ActionButton>
    </article>
  </div>
  <RecordFooter
    icon="tools"
    title="还没有提交工具"
    :loading
    :error
    :cursor
    :empty="!rows.length"
    @next="next"
  >
    <RouterLink v-if="!embedded" class="link" to="/tools">去工具库</RouterLink>
  </RecordFooter>
  <SubmissionDialog v-if="editing" :entry="editing" @saved="saved" @close="editing = undefined" />
</template>
<style scoped>
.submission-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  line-height: 1.5;
}
.submission-heading strong {
  min-width: 0;
}
.status {
  flex: none;
  font-size: 12px;
  line-height: 22px;
  font-weight: 500;
  padding-inline: 8px;
  color: light-dark(#8d5605, #f4c16a);
  background: color-mix(in srgb, currentColor 10%, transparent);
  border-radius: 8px;
}
.status.offline[data-status='approved'] {
  color: var(--muted);
}
.status[data-status='approved'] {
  color: light-dark(#127163, #65d3c0);
}
.status[data-status='rejected'],
.submission .reason {
  color: var(--error);
}
.submission .reason {
  line-height: 1.6;
}
.remove-submission {
  color: var(--error);
}
.submission button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding-inline: 9px;
  border-radius: 9px;
}
.submission button:hover {
  background: var(--weak);
}
@media (max-width: 560px) {
  .submission {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    gap: 4px;
    padding-block: 14px 6px;
  }
  .submission .record-icon {
    display: none;
  }
  .submission > div {
    width: 100%;
    grid-column: 1/-1;
  }
  .submission-heading {
    justify-content: space-between;
  }
  .submission .link {
    grid-column: 2;
  }
}
</style>
