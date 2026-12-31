import { ref, onScopeDispose } from 'vue'
import { ApiError } from '@panmi/shared'
import { errorMessage } from '@/api/http'
import { getInbox, markRead, markAllRead, type Note } from '@/api/messages'
import { getSummary } from '@/api/resource'
import { useSessionStore } from '@/stores/session'
import { cursorGuard, pageItems } from '@/modules/records/cursorGuard'

export function useInbox(personal: boolean, refresh: () => void) {
  const session = useSessionStore()
  const owner = session.user?.id
  const notes = ref<Note[]>([])
  const snapshot = ref('')
  const cursor = ref('')
  const paged = ref(false)
  const advance = cursorGuard()
  const unique = pageItems<Note>()
  const busy = ref(false)
  const markingAll = ref(false)
  const marking = new Set<string>()
  let revision = 0
  const error = ref('')
  const reports = ref(new Set<string>())
  const controller = new AbortController()
  const { signal } = controller
  onScopeDispose(() => controller.abort())
  function failed(e: unknown) {
    if (signal.aborted) return
    error.value = errorMessage(e)
    if (e instanceof ApiError && (personal || e.code === 'CURSOR_INVALID')) {
      if (e.status === 401) session.requireLogin()
      if (e.status === 404 || e.code === 'CURSOR_INVALID') {
        // 公告和个人消息都必须丢弃已失效的续页位置。重试从首屏读取。
        revision++
        notes.value = []
        reports.value.clear()
        snapshot.value = ''
        cursor.value = ''
        paged.value = false
        error.value = personal ? '消息已变化，请刷新' : '公告已变化，请刷新'
        if (personal) refresh()
      }
    }
  }
  async function load() {
    if (busy.value || markingAll.value) return
    const current = revision
    busy.value = true
    error.value = ''
    try {
      const p = await getInbox(personal, cursor.value, signal)
      if (current !== revision || signal.aborted) return
      // 续页不扩大首屏已读快照，避免将期间新到的消息标为已读。
      if (!cursor.value) {
        snapshot.value = p.snapshot || ''
        // 拉取首屏时服务端会同步新公告，再对齐铃铛和面板的未读数。
        if (personal) refresh()
      }
      const next = advance(cursor.value, p.nextCursor)
      notes.value.push(...unique(p.items, !cursor.value, next))
      paged.value = !!cursor.value
      cursor.value = next
    } catch (e) {
      if (current === revision) failed(e)
    } finally {
      busy.value = false
    }
  }
  async function mark(note?: Note) {
    if (!personal || note?.read || markingAll.value) return
    // 同一消息只提交一次。整页已读和翻页互斥，避免旧分页把已读状态倒退。
    if (note) {
      if (marking.has(note.id)) return
      marking.add(note.id)
    } else {
      if (!snapshot.value || busy.value) return
      markingAll.value = true
    }
    error.value = ''
    try {
      if (note) await markRead(note.id)
      else await markAllRead(snapshot.value)
      for (const n of notes.value) if (!note || n.id === note.id) n.read = true
      // 跳转可能先卸载面板，此时组件事件无法传到页头，仍需同步当前账号的红点。
      if (signal.aborted) {
        if (session.user?.id === owner) session.inboxRevision++
      } else refresh()
    } catch (e) {
      failed(e)
    } finally {
      if (note) marking.delete(note.id)
      else markingAll.value = false
    }
  }
  function expand(note: Note) {
    // 举报结论始终可读。每次展开只通过公开摘要确认可访问性，不取链接或触发扣分。
    if (note.type === 'report' && note.targetId) {
      reports.value.delete(note.id)
      getSummary(note.targetId, signal)
        .then(() => reports.value.add(note.id))
        .catch(() => {})
    }
    return mark(note)
  }
  load()
  return { notes, snapshot, cursor, paged, busy, markingAll, error, reports, load, mark, expand }
}
