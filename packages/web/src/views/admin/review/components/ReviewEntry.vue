<script setup lang="ts">
import { computed } from 'vue'
import type { ReviewItem } from '@/api/admin/review'
import type { Decision } from '../composables/useDecision'
import { useSiteStore } from '@/stores/site'
import { formatDateTime } from '@/utils/format'
import ToolComparison from './ToolComparison.vue'
const props = defineProps<{ entry: ReviewItem }>()
defineEmits<{ choose: [action: Decision] }>()
const site = useSiteStore()
const labels = { pending: '待审', approved: '已通过', rejected: '已拒绝' }
const item = computed(() => props.entry.candidate ?? props.entry.approved)
const category = computed(
  () =>
    site.config?.tools.categories.find((x) => x.code === item.value?.category)?.label ??
    item.value?.category,
)
</script>
<template>
  <article class="admin-row admin-entry">
    <div class="record-info">
      <h3>{{ item?.name || '稿件内容不可用' }}</h3>
      <small>
        {{ category }} · {{ entry.submitterName }} 提交 · {{ formatDateTime(entry.createdAt) }}
      </small>
      <p>{{ item?.description }}</p>
      <p class="address">{{ item?.url }}</p>
      <details v-if="entry.approved && entry.candidate">
        <summary>对比已发布与候选版本</summary>
        <ToolComparison :entry />
      </details>
      <p v-if="entry.reason">拒绝原因 · {{ entry.reason }}</p>
      <p v-if="entry.hiddenReason">隐藏原因 · {{ entry.hiddenReason }}</p>
    </div>
    <div class="record-actions">
      <span
        class="record-status"
        :class="{ pending: entry.status === 'pending', done: entry.status === 'approved' }"
      >
        {{ labels[entry.status] }}
      </span>
      <button v-if="item" @click="$emit('choose', 'edit')">编辑</button>
      <template v-if="entry.status === 'pending' && entry.candidate">
        <button class="danger" @click="$emit('choose', 'reject')">拒绝</button>
        <button class="quiet" @click="$emit('choose', 'approve')">通过</button>
      </template>
      <button v-if="entry.approved" @click="$emit('choose', entry.visible ? 'hide' : 'show')">
        {{ entry.visible ? '隐藏' : '恢复展示' }}
      </button>
      <button class="danger" @click="$emit('choose', 'delete')">删除</button>
    </div>
  </article>
</template>
<style scoped>
.address {
  font-size: 13px;
  color: var(--muted);
  overflow-wrap: anywhere;
}
</style>
