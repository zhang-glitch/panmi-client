<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
import ActionLink from '@/components/ActionLink.vue'
import { submissionTone } from '@/modules/tools/submissionTone'
import StatusDot from '@/components/StatusDot.vue'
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
  <div v-if="rows.length" class="record-list submissions">
    <div class="record-heading" aria-hidden="true">
      <span>工具名称</span>
      <span>分类</span>
      <span>投稿日期</span>
      <span>状态</span>
      <span>操作</span>
    </div>
    <VirtualList v-slot="{ batch }" :items="rows">
      <article class="account-row submission" :inert="replacing" v-for="entry in batch" :key="entry.id">
        <div class="submission-tool">
          <ToolIcon
            v-if="entry.candidate || entry.approved"
            :tool="(entry.candidate ?? entry.approved)!"
          />
          <div>
            <strong class="record-text" :title="toolName(entry)">{{ toolName(entry) }}</strong>
            <details v-if="entry.reason || entry.hiddenReason" class="reason">
              <summary>
                {{
                  entry.reason && entry.hiddenReason
                    ? '查看原因'
                    : entry.reason
                      ? '退回原因'
                      : '隐藏原因'
                }}
                <AppIcon name="down" :size="14" />
              </summary>
              <p v-if="entry.reason">
                <span v-if="entry.hiddenReason">退回原因 ·</span>
                {{ entry.reason }}
              </p>
              <p v-if="entry.hiddenReason">
                <span v-if="entry.reason">隐藏原因 ·</span>
                {{ entry.hiddenReason }}
              </p>
            </details>
          </div>
        </div>
        <div class="submission-meta">
          <span class="submission-category record-text" :title="category(entry)">
            {{ category(entry) || '—' }}
          </span>
          <time :datetime="entry.createdAt">{{ formatDate(entry.createdAt) }}</time>
        </div>
        <div class="submission-state">
          <StatusDot class="status" :title="statusHint(entry)" :type="submissionTone(entry)">
            {{ statusLabel(entry) }}
          </StatusDot>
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
.reason {
  font-size: 13px;
  color: var(--secondary);
}
.reason summary {
  display: flex;
  align-items: center;
  gap: 3px;
  list-style: none;
  width: fit-content;
  color: var(--accent);
  min-height: 26px;
}
.reason summary::-webkit-details-marker {
  display: none;
}
.reason[open] svg {
  transform: rotate(180deg);
}
.reason p {
  margin-block: 4px;
  white-space: pre-line;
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
    align-self: start;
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
  }
  .submission-actions button {
    min-height: var(--action-height);
    font-size: var(--action-font-compact);
  }
  .reason summary {
    min-height: 36px;
  }
  .submission-tool,
  .submission-tool > div {
    display: contents;
  }
  .submission-tool strong {
    grid-area: tool;
  }
  .submission .reason {
    grid-column: 1/-1;
    overflow-wrap: anywhere;
  }
  .reason p {
    margin: 0 0 8px;
  }
}
@container (max-width: 300px) {
  .submission-meta {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
