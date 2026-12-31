<script setup lang="ts">
import EmptyState from '@/components/EmptyState.vue'
import { computed, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import type { Note } from '@/api/messages'
import { formatDate, formatDateTime } from '@/utils/format'
import BrandLoading from '@/components/BrandLoading.vue'
import PageTail from '@/modules/records/PageTail.vue'
import { useSessionStore } from '@/stores/session'
import { useInbox } from './useInbox'
const props = defineProps<{ publicOnly?: boolean; unread?: number }>()
const emit = defineEmits<{ refresh: []; navigate: [] }>()
// 页头切换身份时卸载面板，关于弹窗始终只读公开公告。
const personal = !props.publicOnly && !!useSessionStore().user
const { notes, snapshot, cursor, paged, busy, markingAll, error, reports, load, mark, expand } =
  useInbox(personal, () => emit('refresh'))
const categories = { notice: '系统公告', redeem: '积分兑换', tool: '工具投稿', report: '举报反馈' }
const onlyUnread = ref(false)
const more = computed(() => (onlyUnread.value && props.unread === 0 ? '' : cursor.value))
// 由面板统一控制展开项，兼容不支持 details 同名分组的浏览器。
const opened = ref<string>()
function noteTime(note: Note) {
  const time = note.createdAt || note.publishedAt
  if (!time) return ''
  return props.publicOnly && opened.value !== note.id ? formatDate(time) : formatDateTime(time)
}
watch(onlyUnread, () => (opened.value = undefined))
const visible = computed(() =>
  onlyUnread.value ? notes.value.filter((note) => !note.read || opened.value === note.id) : notes.value,
)
function toggle(event: Event, note: Note) {
  // 在未读列表中展开时会自动标记已读，等用户收起后再移出列表。
  const row = event.currentTarget as HTMLDetailsElement
  if (row.open) {
    opened.value = note.id
    expand(note)
  } else if (opened.value === note.id) {
    opened.value = undefined
    if (onlyUnread.value && note.read && row.contains(document.activeElement)) {
      row.closest<HTMLElement>('#panel')?.focus({ preventScroll: true })
    }
  }
}
</script>
<template>
  <section class="inbox" :class="{ announcements: publicOnly }">
    <div class="inbox-heading">
      <h3>{{ personal ? '消息通知' : '公告' }}</h3>
      <span class="count" v-if="personal && unread" :aria-label="unread + ' 条未读'">
        {{ unread > 99 ? '99+' : unread }}
      </span>
      <template v-if="personal && notes.length">
        <!-- 文字点击直接同步模型，避免浏览器二次切换 ElSwitch 的隐藏输入。 -->
        <label @click.self.prevent="onlyUnread = !onlyUnread">
          仅看未读
          <AppSwitch v-model="onlyUnread" size="small" aria-label="仅看未读" />
        </label>
        <button
          v-if="snapshot"
          class="link"
          :disabled="unread === 0 || busy || markingAll"
          @click="mark()"
        >
          全部已读
        </button>
      </template>
    </div>
    <details
      v-for="note in visible"
      :key="note.id"
      :open="opened === note.id"
      @toggle="toggle($event, note)"
    >
      <summary>
        <span v-if="personal || note.createdAt || note.publishedAt" class="note-meta">
          <span v-if="personal && !note.read" class="unread-dot" aria-label="未读"></span>
          <span v-if="personal" class="category">{{ categories[note.type || 'notice'] }}</span>
          <time v-if="note.createdAt || note.publishedAt" :datetime="note.createdAt || note.publishedAt">
            {{ noteTime(note) }}
          </time>
        </span>
        <span class="note-title" :title="note.title">{{ note.title }}</span>
        <AppIcon name="down" :size="15" />
      </summary>
      <div class="note-content">
        <p>{{ note.body }}</p>
        <RouterLink
          v-if="note.type === 'tool'"
          class="link"
          to="/account?tab=submissions"
          @click="emit('navigate')"
        >
          查看我的投稿
        </RouterLink>
        <RouterLink
          v-else-if="note.type === 'redeem'"
          class="link"
          to="/account?tab=transactions"
          @click="emit('navigate')"
        >
          查看积分流水
        </RouterLink>
        <RouterLink
          v-else-if="reports.has(note.id)"
          class="link"
          :to="{ name: 'resource', params: { id: note.targetId } }"
          @click="emit('navigate')"
        >
          查看资源
        </RouterLink>
      </div>
    </details>
    <div v-if="busy && !cursor" class="waiting"><BrandLoading /></div>
    <p v-else-if="error && notes.length && !cursor" role="alert">{{ error }}</p>
    <PageTail
      v-else-if="more || busy || error || (paged && visible.length)"
      :cursor="more"
      :loading="busy"
      :error
      :paused="markingAll"
      @next="load"
    />
    <EmptyState
      class="empty"
      v-else-if="!visible.length"
      :icon="onlyUnread ? 'check' : 'bell'"
      :title="onlyUnread ? '暂无未读消息' : personal ? '暂无消息' : '暂无公告'"
    />
  </section>
</template>
<style scoped>
.inbox {
  --gutter: 18px;
  text-align: left;
  overflow-wrap: anywhere;
  color: var(--ink);
  font-size: 14px;
}
.inbox-heading,
label,
.note-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}
.inbox-heading {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--surface);
  padding: 12px var(--gutter);
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
}
h3 {
  font-size: 16px;
}
.count,
.unread-dot {
  background: #df4054;
  border-radius: 18px;
}
.count {
  color: white;
  padding: 0 5px;
  min-width: 18px;
  font:
    600 11px/18px 'Segoe UI',
    sans-serif;
  text-align: center;
}
label,
.inbox-heading button {
  font-size: var(--action-font-small);
  min-height: 32px;
}
label {
  margin-left: auto;
  color: var(--secondary);
  cursor: pointer;
}
.inbox-heading button {
  margin-left: 6px;
}
.inbox-heading button:disabled {
  color: var(--muted);
}
details {
  margin: 6px max(6px, var(--gutter) - 14px);
  padding: 0 14px;
  border-radius: 12px;
  transition: background-color 0.18s;
  scroll-margin-top: 60px;
}
@media (hover: hover) and (pointer: fine) {
  .inbox:not(.announcements) details:not([open]):has(summary:hover) {
    background: var(--hover-surface);
  }
}
details[open] {
  background: color-mix(in srgb, var(--tint) 60%, var(--surface));
}
.category {
  color: var(--accent);
  font-weight: 600;
}
.note-meta time {
  margin-left: auto;
}
.note-content {
  padding: 12px;
  border-radius: 9px;
  background: var(--surface);
}
.note-content a {
  font-size: 13px;
  font-weight: 600;
}
.note-content a::after {
  content: ' →';
}
summary svg {
  transition: transform 0.18s;
}
@media (prefers-reduced-motion: no-preference) {
  details[open] .note-content {
    animation: reveal-note 0.18s ease-out;
  }
  @keyframes reveal-note {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
  }
}
summary {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 16px;
  align-items: center;
  gap: 4px 12px;
  list-style: none;
  padding: 10px 0;
  cursor: pointer;
  color: var(--muted);
}
summary::-webkit-details-marker {
  display: none;
}
.note-meta {
  font-size: 12px;
  line-height: 18px;
}

.unread-dot {
  width: 7px;
  height: 7px;
}
.note-title {
  grid-column: 1;
  color: var(--ink);
  font-size: 15px;
  line-height: 1.5;
  font-weight: 600;
}
details[open] .note-title {
  text-wrap: balance;
}
details:not([open]) .note-title {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
summary svg {
  grid-column: 2;
  grid-row: 1 / span 2;
}
summary:hover .note-title,
details[open] svg {
  color: var(--accent);
}
details[open] svg {
  transform: rotate(180deg);
}
details[open] summary {
  padding-bottom: 6px;
}
details[open] {
  padding-bottom: 10px;
}
details p {
  white-space: pre-wrap;
  text-wrap: pretty;
  margin: 0;
  color: var(--ink);
  line-height: 1.75;
}
details a.link {
  display: inline-flex;
  align-items: center;
  margin-top: 8px;
}
.empty,
.waiting {
  display: grid;
  justify-items: center;
  gap: 4px;
  padding: 30px 12px 34px;
  text-align: center;
}
.page-tail {
  padding-inline: var(--gutter);
}
[role='alert'] {
  color: var(--error);
  padding: 12px var(--gutter);
}
.announcements.inbox {
  --gutter: 0px;
}
.announcements .inbox-heading {
  position: static;
  padding-bottom: 8px;
}
.announcements details {
  margin: 0;
  padding: 0;
  border-radius: 0;
  background: transparent;
}
.announcements details + details {
  border-top: 1px solid var(--line);
}
.announcements summary {
  display: flex;
  gap: 10px;
  min-height: 48px;
  padding: 10px 0;
}
.announcements .note-title {
  order: -1;
  flex: 1;
  min-width: 0;
  font-size: 14px;
  font-weight: 500;
}
.announcements .note-meta,
.announcements summary svg {
  flex: none;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.announcements details[open] summary {
  display: grid;
  row-gap: 4px;
  padding: 12px 0 6px;
}
.announcements details[open] .note-meta {
  grid-area: 2 / 1;
  justify-self: start;
}
.announcements details[open] summary svg {
  grid-row: 1;
}
.announcements details[open] .note-title {
  color: var(--accent);
  font-weight: 600;
  text-wrap: pretty;
}
.announcements .note-content {
  padding: 0 0 14px;
  background: transparent;
}
.announcements .note-content p {
  color: var(--secondary);
}
@media (max-width: 400px) {
  .inbox {
    --gutter: 12px;
  }
  .inbox-heading,
  label {
    gap: 5px;
  }
  .inbox-heading button {
    margin-left: 2px;
  }
  h3 {
    font-size: 15px;
  }
}
</style>
