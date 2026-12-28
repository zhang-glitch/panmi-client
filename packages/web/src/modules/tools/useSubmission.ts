import { requestId } from '@/utils/requestId'
import { useConfirm } from '@/components/useConfirm'
import { inject, nextTick, onScopeDispose, ref, watch } from 'vue'
import { routerKey } from 'vue-router'
import { useToolDraft, urlProblem } from './useToolDraft'
import { ApiError } from '@panmi/shared'
import {
  createSubmission,
  editSubmission,
  getOwnSubmission,
  getSubmissions,
  type Submission,
} from '@/api/tools'
import { errorMessage } from '@/api/http'
import { useSessionStore } from '@/stores/session'

export function useSubmission(
  entry: Submission | undefined,
  saved: (result: Submission) => void,
  focusInvalid: () => void,
) {
  const ask = useConfirm()
  const session = useSessionStore()
  const busy = ref(false)
  const error = ref('')
  const urlError = ref('')
  // 只编辑候选副本。重审保留线上版本，冲突时先展示服务器最新稿再由作者决定。
  const version = ref(entry)
  const latest = ref<Submission>()
  const source =
    session.isAdmin && entry?.approved ? entry.approved : (entry?.candidate ?? entry?.approved)
  const model = useToolDraft(source)
  const { draft, tags, dirty, validate } = model
  let key = requestId()
  watch(draft, () => {
    // 只有载荷改变才开始新动作。超时未改动时保留原幂等键。
    key = requestId()
    error.value = ''
  })
  // 网址判重只对该网址有效，修改简介、标签等不应让错误消失。
  watch(
    () => draft.url,
    () => {
      urlError.value = ''
    },
  )
  const controller = new AbortController()
  const { signal } = controller
  async function leave() {
    return (
      !busy.value && (!dirty.value || (await ask('已填写的投稿内容不会保存。', '放弃修改', '继续编辑')))
    )
  }
  function beforeUnload(e: BeforeUnloadEvent) {
    if (dirty.value || busy.value) e.preventDefault()
  }
  const unregister = inject(routerKey, null)?.beforeEach(leave)
  window.addEventListener('beforeunload', beforeUnload)
  onScopeDispose(() => {
    controller.abort()
    unregister?.()
    window.removeEventListener('beforeunload', beforeUnload)
  })
  async function compare(id: string) {
    // 新版接口按本人和投稿 ID 精确读取。旧服务忽略 id 并返回分页时才沿用游标。
    let page = await getOwnSubmission(id, signal)
    while (!signal.aborted) {
      latest.value = page.items.find((item) => item.id === id)
      if (latest.value || !page.nextCursor) return
      page = await getSubmissions(page.nextCursor, signal)
    }
  }
  function acceptVersion() {
    version.value = latest.value
    latest.value = undefined
    error.value = ''
  }
  async function submit() {
    if (busy.value || latest.value || urlError.value) return
    if (validate()) {
      focusInvalid()
      return
    }
    error.value = ''
    busy.value = true
    const body = { ...draft, tags: tags.value }
    try {
      const result = await session.accountCache.change(
        ['submissions', 'favorites'],
        version.value ? editSubmission(version.value, body) : createSubmission(body, key),
      )
      if (!signal.aborted) saved(result)
    } catch (e) {
      if (signal.aborted) return
      urlError.value = urlProblem(e)
      if (urlError.value) {
        busy.value = false
        // 等表单解除禁用后再交给弹窗聚焦，避免浏览器忽略 focus。
        await nextTick()
        focusInvalid()
      } else {
        error.value = errorMessage(e)
        if (e instanceof ApiError) {
          if (e.status === 401) session.requireLogin()
          if (e.code === 'IDEMPOTENCY_CONFLICT') key = requestId()
          if (e.code === 'VERSION_CONFLICT' && entry)
            await compare(entry.id).catch((err) => {
              error.value = errorMessage(err)
            })
        }
      }
    } finally {
      busy.value = false
    }
  }
  return { model, busy, error, urlError, leave, submit, latest, acceptVersion }
}
