<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useSessionStore } from '@/stores/session'
import { errorMessage } from '@/api/http'
import { getInbox, markRead, markAllRead, type Note } from '@/api/messages'

const session = useSessionStore()
const notes = ref<Note[]>([])
const snapshot = ref('')
const cursor = ref('')
const busy = ref(false)
const error = ref('')
const emit = defineEmits<{ refresh: [] }>()
const controller = new AbortController()
onBeforeUnmount(() => controller.abort())
onMounted(load)
async function load() {
  busy.value = true
  error.value = ''
  try {
    const p = await getInbox(!!session.user, cursor.value, controller.signal)
    // 全部已读以打开列表时的快照为准，翻页时不扩大已读范围。
    if (!cursor.value) snapshot.value = p.snapshot || ''
    notes.value.push(...p.items)
    cursor.value = p.nextCursor || ''
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function mark(note?: Note) {
  if (!session.user || note?.read) return
  error.value = ''
  try {
    if (note) await markRead(note.id)
    else await markAllRead(snapshot.value)
    for (const n of notes.value) if (!note || n.id === note.id) n.read = true
    emit('refresh')
  } catch (e) {
    error.value = errorMessage(e)
  }
}
</script>
<template>
  <section class="inbox">
    <div class="subhead">
      <h3>{{ session.user ? '消息' : '公告' }}</h3>
      <button v-if="session.user && snapshot && notes.length" class="link" @click="mark()">
        全部已读
      </button>
    </div>
    <details
      v-for="note in notes"
      :key="note.id"
      @toggle="($event.target as HTMLDetailsElement).open && mark(note)"
    >
      <summary>{{ session.user && !note.read ? '● ' : '' }}{{ note.title }}</summary>
      {{ note.body }}
    </details>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="busy">加载中…</p>
    <button v-else-if="cursor || (error && !notes.length)" @click="load">
      {{ error ? '重试' : '加载更多' }}
    </button>
    <p v-else-if="!notes.length">暂无消息</p>
  </section>
</template>
