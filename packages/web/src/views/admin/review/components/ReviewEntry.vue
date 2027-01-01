<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
import ActionLink from '@/components/ActionLink.vue'
import IconButton from '@/components/IconButton.vue'
import SubmissionStatus from '@/modules/tools/SubmissionStatus.vue'
import { computed, ref } from 'vue'
import PhoneSheet from '@/components/PhoneSheet.vue'
import AppIcon from '@/components/AppIcon.vue'
import CopyIcon from '@/components/CopyIcon.vue'
import { useCopy } from '@/components/useCopy'
import type { ReviewItem } from '@/api/admin/review'
import type { Decision } from '../composables/useDecision'
import { useSiteStore } from '@/stores/site'
import { formatDateTime } from '@/utils/format'
import ToolComparison from './ToolComparison.vue'
const props = defineProps<{ entry: ReviewItem }>()
const emit = defineEmits<{ choose: [action: Decision] }>()
const more = ref(false)
function choosePublication(action: Decision) {
  more.value = false
  emit('choose', action)
}
const site = useSiteStore()
const { copy, copied, manual } = useCopy()
const comparing = computed(() => !!(props.entry.candidate && props.entry.approved))
const pending = computed(() => props.entry.status === 'pending' && !!props.entry.candidate)
const visibility = computed(() => (props.entry.visible ? 'hide' : 'show'))
const labels = { pending: '待审', rejected: '已拒绝' }
const item = computed(() => props.entry.candidate ?? props.entry.approved)
const category = computed(
  () =>
    site.config?.tools.categories.find((x) => x.code === item.value?.category)?.label ??
    item.value?.category,
)
</script>
<template>
  <article class="admin-entry moderation-row review-entry" :class="{ awaiting: pending }">
    <div class="record-info">
      <div class="record-title">
        <h3 :title="item?.name || '稿件内容不可用'">{{ item?.name || '稿件内容不可用' }}</h3>
        <span v-if="category" class="review-kind" :title="category">{{ category }}</span>
      </div>
      <p class="record-description" :title="item?.description">{{ item?.description }}</p>
      <div v-if="item?.url" class="address">
        <a
          :title="item.url"
          v-if="/^https?:\/\//i.test(item.url)"
          :href="item.url"
          target="_blank"
          rel="noopener noreferrer nofollow"
          :aria-label="'在新标签页打开 ' + item.url"
        >
          <span>{{ item.url }}</span>
          <AppIcon name="jump" :size="14" />
        </a>
        <span v-else :title="item.url">{{ item.url }}</span>
        <IconButton
          class="copy-url"
          :aria-label="copied ? '网址已复制' : '复制工具网址'"
          @click="copy(item.url)"
        >
          <CopyIcon :copied="!!copied" :size="15" />
        </IconButton>
      </div>
      <small v-if="manual" role="status">复制失败，请选中网址手动复制</small>
    </div>
    <div class="record-meta">
      <span>
        <AppIcon name="user" :size="14" />
        <span class="record-author" :title="entry.submitterName">{{ entry.submitterName }}</span>
      </span>
      <time :datetime="entry.createdAt">{{ formatDateTime(entry.createdAt) }}</time>
    </div>
    <div class="review-state">
      <SubmissionStatus
        admin
        class="record-status"
        :entry
        :name="item?.name || '稿件内容不可用'"
        :label="
          entry.status === 'approved' ? (entry.visible ? '已发布' : '已隐藏') : labels[entry.status]
        "
      />
      <span v-if="comparing" class="publication">原版{{ entry.visible ? '展示中' : '已隐藏' }}</span>
    </div>
    <div class="review-footer">
      <ActionGroup class="moderation-actions">
        <ActionLink v-if="item" class="edit-action" @click="$emit('choose', 'edit')">
          {{ comparing ? '编辑已发布版' : '编辑' }}
        </ActionLink>
        <template v-if="pending">
          <ActionLink danger class="reject-action" @click="$emit('choose', 'reject')">拒绝</ActionLink>
          <ActionLink @click="$emit('choose', 'approve')">通过</ActionLink>
        </template>
        <ActionLink
          v-if="pending && entry.approved"
          class="more-review"
          aria-haspopup="dialog"
          :aria-expanded="more"
          @click="more = true"
        >
          更多
        </ActionLink>
        <component
          :is="more ? PhoneSheet : 'div'"
          :title="more ? '更多操作' : undefined"
          @close="more = false"
        >
          <ActionGroup class="publication-actions">
            <ActionLink
              v-if="entry.approved"
              class="visibility-action"
              :danger="entry.visible"
              @click="choosePublication(visibility)"
            >
              {{ entry.visible ? '隐藏' : '恢复展示' }}
            </ActionLink>
            <ActionLink danger @click="choosePublication('delete')">删除</ActionLink>
          </ActionGroup>
        </component>
      </ActionGroup>
      <details class="compare">
        <summary>
          {{ comparing ? '对比已发布与候选版本' : '查看稿件详情' }}
          <AppIcon name="down" :size="15" />
        </summary>
        <ToolComparison :entry />
      </details>
    </div>
  </article>
</template>
<style scoped>
.address,
.address button {
  display: flex;
  align-items: center;
}
.address {
  font-size: 13px;
  gap: 3px;
  min-width: 0;
}
.address a {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--accent);
  min-width: 0;
  max-width: 100%;
  line-height: 1.6;
}
.address a:hover {
  color: var(--ink);
}
.address .copy-url {
  color: var(--muted);
  width: 32px;
  flex: none;
  justify-content: center;
  border-radius: 8px;
}
.publication {
  font-size: 12px;
  color: var(--muted);
}
.review-footer {
  display: contents;
}
.compare {
  grid-column: 1/-1;
}
.compare summary {
  display: flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  font-size: 13px;
  padding: 0;
  min-height: 36px;
  list-style: none;
}
.compare[open] summary svg {
  transform: rotate(180deg);
}
.admin-sheet .admin-entry.review-entry {
  grid-template-columns: var(--review-grid);
  grid-template-areas: 'tool author status actions';
  padding: 12px 16px 6px;
  gap: 2px 16px;
}
.review-entry:first-child {
  border-top-color: transparent;
}
.review-entry .record-info {
  grid-area: tool;
}
.review-entry .record-title h3 {
  font-size: 16px;
}
.review-kind {
  flex: none;
  max-width: 40%;
  font-size: 12px;
  color: var(--secondary);
  background: var(--weak);
  padding: 2px 7px;
  border-radius: 5px;
}
.review-entry .record-description {
  margin-top: 3px;
  font-size: 13px;
}
.review-entry .record-meta {
  grid-area: author;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  margin: 0;
  min-width: 0;
}
.record-meta > span {
  color: var(--ink);
  font-weight: 500;
}
.record-meta time {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.review-state {
  grid-area: status;
  display: flex;
  gap: 5px;
  align-items: flex-start;
  flex-direction: column;
}
.review-entry .moderation-actions {
  grid-area: actions;
  white-space: nowrap;
  justify-content: flex-end;
  gap: var(--action-tight-gap);
}
.review-entry .more-review {
  display: none;
}
@media (max-width: 374px) {
  .review-entry .more-review {
    display: inline-flex;
  }
  .review-entry .more-review + div {
    display: none;
  }
  .review-entry dialog .publication-actions {
    flex-direction: column;
    align-items: stretch;
  }
}
.review-entry .publication-actions {
  flex-wrap: nowrap;
  gap: var(--action-tight-gap);
}
.address a svg {
  flex: none;
}
.address > span,
.address a span {
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}
@media (max-width: 1000px) {
  .admin-sheet .admin-entry.review-entry {
    /* 上排的内容可用到状态列前，避免为下排的整组操作留白。 */
    grid-template-columns: minmax(0, 1fr) auto 88px;
    grid-template-areas: 'tool tool status' 'author actions actions';
    padding: 12px 10px 6px;
    gap: 2px 12px;
  }
  .review-state {
    justify-self: end;
    align-self: start;
    align-items: flex-end;
    max-width: 88px;
  }
  .review-entry .record-meta {
    flex-direction: row;
    align-items: center;
    gap: 5px var(--action-link-gap);
  }
}
@media (max-width: 720px) {
  .admin-sheet .admin-entry.review-entry {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'tool status';
    padding-block: 10px 4px;
    gap: 0 8px;
  }
  .review-entry .record-title {
    grid-area: tool;
    align-self: center;
    gap: 4px;
  }
  .review-kind {
    max-width: max(56px, 40%);
    padding-inline: 4px;
  }
  .review-entry .record-info {
    display: contents;
  }
  .record-description,
  .address,
  .record-info small {
    grid-column: 1/-1;
  }
  .review-entry .record-description {
    margin-top: 4px;
  }
  .review-entry .address .copy-url {
    width: 44px;
    min-height: 44px;
  }
  /* 原因入口由 SubmissionStatus 的伪元素提供 44px 热区。 */
  .review-entry .review-state :deep(button.reason-trigger) {
    min-height: 0;
  }
  .review-entry .review-state {
    max-width: none;
    align-self: center;
    flex-direction: row;
    gap: var(--action-icon-gap);
    justify-content: flex-end;
    align-items: center;
  }

  .review-entry .record-meta,
  .review-entry .review-footer {
    grid-area: auto / 1 / auto / -1;
  }
  .review-entry .record-meta {
    margin-block: 1px 3px;
  }
  /* 能并排时左侧查看详情、右侧操作。空间不足时整组换行，展开后正文独占整行。 */
  .review-footer {
    display: flex;
    flex-flow: row-reverse wrap;
    align-items: center;
    column-gap: 8px;
  }
  .review-footer .compare {
    margin-right: auto;
    min-width: 0;
  }
  /* 展开时摘要留在原行，只有详情内容独占下一行，避免「查看稿件详情」跳到下方。 */
  .review-footer .compare[open] {
    display: contents;
  }
  .review-footer .compare[open] > summary {
    margin-right: auto;
    min-width: 0;
  }
  .review-footer .compare[open] > .comparison {
    flex: 0 0 100%;
    order: 2;
  }
  .review-footer summary {
    white-space: nowrap;
  }
}
@media (max-width: 720px), (pointer: coarse) {
  .review-entry .address a,
  .review-entry .compare summary {
    min-height: var(--action-height);
  }
}
</style>
