import { computed, reactive } from 'vue'
import { publish, updateNotice, type AdminNotice } from '@/api/admin/site'
import { useModeration } from '@/modules/admin/useModeration'
import { write } from '@/utils/storage'
import { useSessionStore } from '@/stores/session'
export function useNoticeEditor(entry: AdminNotice | undefined, done: (text: string) => void) {
  const session = useSessionStore()
  const { busy, error, stale, execute, idempotency } = useModeration()
  const draft = reactive({
    title: entry?.title ?? '',
    body: entry?.body ?? '',
    published: entry?.published ?? true,
  })
  const initial = JSON.stringify(draft)
  const dirty = computed(() => initial !== JSON.stringify(draft))
  const valid = computed(() => !!draft.title && !!draft.body)
  const label = computed(() => {
    if (!draft.published) return entry?.published ? '下线公告' : '保存草稿'
    if (entry?.published) return '更新公告'
    return entry?.publishedAt ? '恢复发布' : '发布公告'
  })
  function submit() {
    if (stale.value || !valid.value) return
    return execute(async (signal) => {
      // 首发采用幂等键，编辑、下线和恢复提交所见版本，首发时间由服务端保留。
      if (entry) await updateNotice(entry, draft, signal)
      else await publish(draft, idempotency(draft), signal)
      if (signal.aborted) return
      session.inboxRevision++
      if (entry?.published || draft.published) write('panmi-notices-updated', String(Date.now()))
      done(label.value + '成功')
    })
  }
  return { draft, dirty, busy, valid, stale, error, label, submit }
}
