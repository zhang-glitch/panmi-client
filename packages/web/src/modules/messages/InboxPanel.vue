<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import { useSessionStore } from '@/stores/session'
import { useInbox } from './useInbox'
const props = defineProps<{ publicOnly?: boolean }>()
const emit = defineEmits<{ refresh: []; navigate: [] }>()
// 页头切换身份时卸载面板，关于弹窗始终只读公开公告。
const personal = !props.publicOnly && !!useSessionStore().user
const { notes, snapshot, cursor, busy, error, reports, load, mark, expand } = useInbox(personal, () =>
  emit('refresh'),
)
</script>
<template>
  <section class="inbox">
    <div class="subhead">
      <h3>{{ personal ? '消息' : '公告' }}</h3>
      <button v-if="personal && snapshot && notes.length" class="link" @click="mark()">全部已读</button>
    </div>
    <details
      v-for="note in notes"
      :key="note.id"
      @toggle="($event.target as HTMLDetailsElement).open && expand(note)"
    >
      <summary>{{ personal && !note.read ? '● ' : '' }}{{ note.title }}</summary>
      <p>{{ note.body }}</p>
      <RouterLink
        v-if="note.type === 'tool'"
        class="link"
        to="/points?tab=submissions"
        @click="emit('navigate')"
      >
        查看我的投稿
      </RouterLink>
      <RouterLink
        v-else-if="note.type === 'redeem'"
        class="link"
        to="/points?tab=transactions"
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
    </details>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="busy"><BrandLoading /></p>
    <button v-else-if="cursor || (error && !notes.length)" @click="load">
      {{ error ? '重试' : '加载更多' }}
    </button>
    <p v-else-if="!notes.length">{{ personal ? '暂无消息' : '暂无公告' }}</p>
  </section>
</template>
<style scoped>
.inbox {
  max-width: 100%;
  text-align: left;
  overflow-wrap: anywhere;
}
details p {
  white-space: pre-wrap;
  margin: 8px 0;
  color: var(--secondary);
}
</style>
