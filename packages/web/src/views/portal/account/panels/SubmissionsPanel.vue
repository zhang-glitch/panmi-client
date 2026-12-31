<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
import ActionLink from '@/components/ActionLink.vue'
import SubmissionStatus from '@/modules/tools/SubmissionStatus.vue'
import { watch } from 'vue'
import ToolIcon from '@/modules/tools/ToolIcon.vue'
import { useSiteStore } from '@/stores/site'
import AppIcon from '@/components/AppIcon.vue'
import type { Submission } from '@/api/tools'
import { formatDate } from '@/utils/format'
import { useSubmissions } from '../composables/useSubmissions'
import RecordFooter from '../components/RecordFooter.vue'
import VirtualList from '@/modules/records/VirtualList.vue'
import SubmissionDialog from '@/modules/tools/SubmissionDialog.vue'
const {
  rows,
  loading,
  replacing,
  error,
  cursor,
  paged,
  next,
  refilter,
  editing,
  deleting,
  failure,
  remove,
  saved,
} = useSubmissions()
const site = useSiteStore()
function toolName(entry: Submission) {
  return (entry.candidate ?? entry.approved)?.name || '稿件内容不可用'
}
function category(entry: Submission) {
  const code = (entry.candidate ?? entry.approved)?.category
  return site.config?.tools.categories.find((item) => item.code === code)?.label || code
}
function statusLabel(entry: Submission) {
  if (entry.status === 'approved') return entry.visible ? '已发布' : '未展示'
  if (entry.status === 'pending') return entry.visible ? '新版待审核' : '待审核'
  return entry.visible ? '新版已退回' : '已退回'
}
function statusHint(entry: Submission) {
  if (!entry.visible || entry.status === 'approved') return
  return entry.status === 'pending'
    ? '新版正在审核，工具库仍展示上次发布的版本。'
    : '新版未通过审核，工具库仍展示上次发布的版本。'
}
const props = defineProps<{ revision?: number; embedded?: boolean }>()
watch(() => props.revision, refilter)
</script>
<template>
  <p role="alert" v-if="failure">{{ failure }}</p>
  <div :class="rows.length ? 'record-list submissions' : 'record-placeholder'">
    <div v-if="rows.length" class="record-heading" aria-hidden="true">
      <span>工具名称</span>
      <span>分类</span>
      <span>投稿日期</span>
      <span>状态</span>
      <span>操作</span>
    </div>
    <VirtualList v-if="rows.length" v-slot="{ batch }" :items="rows">
      <article class="account-row submission" :inert="replacing" v-for="entry in batch" :key="entry.id">
        <div class="submission-tool">
          <ToolIcon
            v-if="entry.candidate || entry.approved"
            :tool="(entry.candidate ?? entry.approved)!"
          />
          <div>
            <strong class="record-text" :title="toolName(entry)">{{ toolName(entry) }}</strong>
          </div>
        </div>
        <div class="submission-meta">
          <span class="submission-category record-text" :title="category(entry)">
            {{ category(entry) || '—' }}
          </span>
          <time :datetime="entry.createdAt">{{ formatDate(entry.createdAt) }}</time>
        </div>
        <div class="submission-state">
          <SubmissionStatus
            class="status"
            :entry
            :name="toolName(entry)"
            :label="statusLabel(entry)"
            :hint="statusHint(entry)"
          />
        </div>
        <ActionGroup class="submission-actions">
          <ActionLink class="link" :disabled="!!deleting" @click="editing = entry">
            <AppIcon name="edit" :size="15" />
            编辑
          </ActionLink>
          <ActionLink
            danger
            class="remove-submission"
            :busy="deleting === entry.id"
            :disabled="!!deleting"
            @click="remove(entry)"
          >
            <AppIcon name="trash" :size="15" />
            删除
          </ActionLink>
        </ActionGroup>
      </article>
    </VirtualList>
    <RecordFooter
      icon="tools"
      title="还没有提交工具"
      :loading
      :error
      :cursor
      :paged
      :empty="!rows.length"
      @next="next"
    >
      <RouterLink v-if="!embedded" class="link" to="/tools">去工具库</RouterLink>
    </RecordFooter>
  </div>
  <SubmissionDialog v-if="editing" :entry="editing" @saved="saved" @close="editing = undefined" />
</template>
<style scoped>
.submissions {
  --columns: minmax(0, 2.2fr) minmax(72px, 1fr) minmax(94px, 1fr) minmax(88px, 1fr) 128px;
}
.submission-tool {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  --icon-size: 36px;
}
.submission-tool > div {
  min-width: 0;
}
.submission-meta {
  display: contents;
}
.submission-category {
  color: var(--secondary);
}
.submission-state {
  display: flex;
  align-items: center;
}
.submission .submission-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  margin-right: calc(-1 * var(--action-inset));
  gap: var(--action-tight-gap);
}
@container (max-width: 640px) {
  .submission {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    grid-template-areas: 'tool tool state' 'meta actions actions';
    gap: 3px 8px;
    padding-block: 14px 6px;
  }
  .submission-tool .tool-icon {
    display: none;
  }
  .submission .submission-state {
    grid-area: state;
    @media (min-width: 721px) {
      align-self: start;
    }
    text-align: right;
    margin-right: 0;
  }
  .submission-meta {
    grid-area: meta;
    display: flex;
    width: 100%;
    align-items: center;
    gap: 2px 8px;
    font-size: 12px;
  }
  .submission time {
    flex: none;
    white-space: nowrap;
    font-size: 12px;
  }
  .submission-actions {
    grid-area: actions;
    flex-wrap: nowrap;
  }
  .submission-actions button {
    min-height: var(--action-height);
    font-size: var(--action-font-compact);
  }
  .submission-tool,
  .submission-tool > div {
    display: contents;
  }
  .submission-tool strong {
    grid-area: tool;
  }
}
@container (max-width: 300px) {
  .submission-meta {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
