<script setup lang="ts">
import { computed } from 'vue'
import { ElDropdown, ElDropdownItem, ElDropdownMenu } from 'element-plus'
import AppIcon from '@/components/AppIcon.vue'
import { useCopy } from '@/components/useCopy'
import type { ReviewItem } from '@/api/admin/review'
import type { Decision } from '../composables/useDecision'
import { useSiteStore } from '@/stores/site'
import { formatDateTime } from '@/utils/format'
import ToolComparison from './ToolComparison.vue'
const props = defineProps<{ entry: ReviewItem }>()
defineEmits<{ choose: [action: Decision] }>()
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
        <h3>{{ item?.name || '稿件内容不可用' }}</h3>
        <span v-if="category" class="review-kind">{{ category }}</span>
      </div>
      <p v-if="item?.description" class="record-description">{{ item.description }}</p>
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
        <span v-else>{{ item.url }}</span>
        <button
          class="copy-url"
          :aria-label="copied ? '网址已复制' : '复制工具网址'"
          @click="copy(item.url)"
        >
          <AppIcon :name="copied ? 'check' : 'copy'" :size="15" />
        </button>
      </div>
      <small v-if="manual" role="status">复制失败，请选中网址手动复制</small>
      <details class="record-note" v-if="entry.reason || entry.hiddenReason">
        <summary>
          查看原因
          <AppIcon name="down" :size="14" />
        </summary>
        <p v-if="entry.reason">拒绝原因 · {{ entry.reason }}</p>
        <p v-if="entry.hiddenReason">隐藏原因 · {{ entry.hiddenReason }}</p>
      </details>
    </div>
    <div class="record-meta">
      <span>
        <AppIcon name="user" :size="14" />
        {{ entry.submitterName }}
      </span>
      <time :datetime="entry.createdAt">{{ formatDateTime(entry.createdAt) }}</time>
    </div>
    <div class="review-state">
      <span
        class="record-status"
        :class="{
          pending: entry.status === 'pending',
          done: entry.status === 'approved' && entry.visible,
          denied: entry.status === 'rejected',
        }"
      >
        {{ entry.status === 'approved' ? (entry.visible ? '已发布' : '已隐藏') : labels[entry.status] }}
      </span>
      <span v-if="comparing" class="publication">原版{{ entry.visible ? '展示中' : '已隐藏' }}</span>
    </div>
    <div class="moderation-actions">
      <button v-if="item" class="edit-action row-action" @click="$emit('choose', 'edit')">
        {{ comparing ? '编辑已发布版' : '编辑' }}
      </button>
      <template v-if="pending">
        <button class="reject-action row-action" @click="$emit('choose', 'reject')">拒绝</button>
        <button class="row-action" @click="$emit('choose', 'approve')">通过</button>
      </template>
      <button
        v-else-if="entry.approved"
        class="row-action visibility-action"
        @click="$emit('choose', visibility)"
      >
        {{ entry.visible ? '隐藏' : '恢复展示' }}
      </button>
      <ElDropdown
        persistent
        trigger="click"
        placement="bottom-end"
        :teleported="false"
        popper-class="admin-more-menu"
      >
        <button type="button" class="more-actions" :aria-label="'更多操作 ' + (item?.name || '稿件')">
          <AppIcon name="more" />
        </button>
        <template #dropdown>
          <ElDropdownMenu>
            <ElDropdownItem v-if="pending && entry.approved" @click="$emit('choose', visibility)">
              <AppIcon :name="entry.visible ? 'eyeOff' : 'eye'" :size="15" />
              {{ entry.visible ? '隐藏' : '恢复展示' }}
            </ElDropdownItem>
            <ElDropdownItem class="destructive" @click="$emit('choose', 'delete')">
              <AppIcon name="trash" :size="15" />
              删除
            </ElDropdownItem>
          </ElDropdownMenu>
        </template>
      </ElDropdown>
    </div>
    <details v-if="comparing" class="compare">
      <summary>
        对比已发布与候选版本
        <AppIcon name="down" :size="15" />
      </summary>
      <ToolComparison :entry />
    </details>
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
.compare {
  grid-column: 1/-1;
}
.record-note summary,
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
.record-note[open] summary svg,
.compare[open] summary svg {
  transform: rotate(180deg);
}
.admin-sheet .admin-entry.review-entry {
  grid-template-columns: var(--review-grid);
  grid-template-areas: 'tool author status actions';
  padding: 13px 16px;
  gap: 10px 16px;
}
.review-entry:first-child {
  border-top: none;
}
.review-entry .record-info {
  grid-area: tool;
}
.review-entry .record-title h3 {
  font-size: 16px;
}
.review-entry .record-note {
  margin: 0;
  padding: 0;
  background: none;
  color: var(--secondary);
  overflow-wrap: anywhere;
}
.review-entry .record-note summary {
  min-height: 28px;
  color: var(--accent);
}
.review-kind {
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
.record-meta span {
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
  justify-content: flex-end;
  gap: 6px;
}
.address a span {
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}
@media (max-width: 1000px) {
  .admin-sheet .admin-entry.review-entry {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'tool status' 'author actions';
    padding: 16px 10px;
    gap: 8px 12px;
  }
  .review-state {
    align-self: start;
    align-items: flex-end;
    max-width: 112px;
  }
  .review-entry .record-meta {
    flex-direction: row;
    align-items: center;
    gap: 5px 12px;
  }
}
@media (max-width: 720px) {
  .admin-sheet .admin-entry.review-entry {
    grid-template-areas: 'tool status';
    padding: 14px 2px;
    row-gap: 6px;
  }
  .review-entry .moderation-actions {
    gap: 4px;
    padding-top: 4px;
  }
  .review-entry .moderation-actions button {
    min-height: 44px;
  }
  .review-entry .moderation-actions .edit-action {
    padding-inline: 2px;
  }
  .review-entry .moderation-actions .more-actions {
    width: 44px;
  }
  .review-entry .moderation-actions .primary {
    padding-inline: 10px;
  }
  .review-entry .record-title {
    gap: 5px;
  }
  .review-entry .record-info {
    display: contents;
  }
  .record-title {
    grid-area: tool;
    align-self: start;
  }
  .record-description,
  .address,
  .record-note,
  .record-info small {
    grid-column: 1/-1;
  }
  .review-entry:not(.awaiting) .moderation-actions .edit-action {
    margin-right: 0;
    padding-inline: 10px;
  }
  .address a span {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .review-entry .record-description {
    margin-top: 0;
  }
  .review-entry .address .copy-url {
    width: 44px;
    min-height: 44px;
  }
  .review-entry .record-note {
    margin: 0;
  }
  .review-entry .review-state {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 3px;
    justify-content: flex-end;
    align-items: center;
  }
  .review-entry .review-state .publication {
    font-size: 11px;
  }

  .review-entry .record-meta,
  .review-entry .moderation-actions {
    grid-area: auto / 1 / auto / -1;
  }
}
</style>
