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
const labels = { pending: '待审', approved: '已通过', rejected: '已拒绝' }
const item = computed(() => props.entry.candidate ?? props.entry.approved)
const category = computed(
  () =>
    site.config?.tools.categories.find((x) => x.code === item.value?.category)?.label ??
    item.value?.category,
)
</script>
<template>
  <article class="admin-entry moderation-row">
    <div class="record-info">
      <div class="record-title">
        <h3>{{ item?.name || '稿件内容不可用' }}</h3>
        <span
          class="record-status"
          :class="{
            pending: entry.status === 'pending',
            done: entry.status === 'approved',
            denied: entry.status === 'rejected',
          }"
        >
          {{ labels[entry.status] }}
        </span>
        <span v-if="entry.approved" class="publication">
          {{ comparing ? '已发布版' : '' }}{{ entry.visible ? '展示中' : '已隐藏' }}
        </span>
      </div>
      <p v-if="item?.description" class="record-description">{{ item.description }}</p>
      <div v-if="item?.url" class="address">
        <a
          v-if="/^https?:\/\//i.test(item.url)"
          :href="item.url"
          target="_blank"
          rel="noopener noreferrer nofollow"
          :aria-label="'在新标签页打开 ' + item.url"
        >
          {{ item.url }}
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
      <div class="record-meta">
        <span v-if="category">{{ category }}</span>
        <span>
          <AppIcon name="user" :size="14" />
          {{ entry.submitterName }}
        </span>
        <time :datetime="entry.createdAt">{{ formatDateTime(entry.createdAt) }}</time>
      </div>
      <p class="record-note" v-if="entry.reason">拒绝原因 · {{ entry.reason }}</p>
      <p class="record-note" v-if="entry.hiddenReason">隐藏原因 · {{ entry.hiddenReason }}</p>
    </div>
    <div class="moderation-actions">
      <button v-if="item" class="edit-action" @click="$emit('choose', 'edit')">
        <AppIcon name="edit" :size="16" />
        {{ comparing ? '编辑已发布版' : '编辑' }}
      </button>
      <template v-if="pending">
        <button class="reject-action" @click="$emit('choose', 'reject')">拒绝</button>
        <button class="primary" @click="$emit('choose', 'approve')">
          <AppIcon name="check" :size="16" />
          通过
        </button>
      </template>
      <button v-else-if="entry.approved" class="quiet" @click="$emit('choose', visibility)">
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
  color: var(--accent);
  min-width: 0;
  line-height: 1.6;
}
.address a:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.address a svg {
  display: inline-block;
  vertical-align: middle;
  margin-left: 4px;
}
.address .copy-url {
  color: var(--muted);
  width: 32px;
  flex: none;
  justify-content: center;
  border-radius: 8px;
}
.address .copy-url:hover {
  background: var(--weak);
  color: var(--accent);
}
.publication {
  font-size: 12px;
  color: var(--muted);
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
.moderation-actions .reject-action {
  color: var(--error);
  background: color-mix(in srgb, var(--error) 8%, var(--surface));
  padding: 0 14px;
}
.moderation-actions .reject-action:hover {
  background: color-mix(in srgb, var(--error) 14%, var(--surface));
}
@media (max-width: 460px) {
  .moderation-actions .edit-action {
    padding-inline: 0;
    font-size: 13px;
  }
  .moderation-actions .edit-action svg {
    display: none;
  }
  .moderation-actions .reject-action {
    padding-inline: 10px;
  }
}
</style>
