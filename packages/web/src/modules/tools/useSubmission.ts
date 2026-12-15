import { inject, nextTick, onScopeDispose, ref, watch } from 'vue'
import { routerKey } from 'vue-router'
import { useToolDraft, urlProblem } from './useToolDraft'
import { ApiError } from '@panmi/shared'
import { createSubmission, editSubmission, getSubmissions, type Submission } from '@/api/tools'
import { errorMessage } from '@/api/http'
import { useSessionStore } from '@/stores/session'

export function useSubmission(entry: Submission | undefined, saved: () => void, focusUrl: () => void) {
  const session = useSessionStore()
  const busy = ref(false)
  const error = ref('')
  const urlError = ref('')
  // 只编辑候选副本。重审保留线上版本，冲突时先展示服务器最新稿再由作者决定。
  const version = ref(entry)
  const latest = ref<Submission>()
  const source = entry?.candidate ?? entry?.approved
  const model = useToolDraft(source)
  const { draft, tags, dirty, validate } = model
  let key = crypto.randomUUID()
  watch(draft, () => {
    // 只有载荷改变才开始新动作。超时未改动时保留原幂等键。
    key = crypto.randomUUID()
    error.value = urlError.value = ''
  })
  const controller = new AbortController()
  const { signal } = controller
  function leave() {
    return !busy.value && (!dirty.value || window.confirm('放弃尚未提交的修改？'))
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
    let cursor = ''
    do {
      const page = await getSubmissions(cursor, signal)
      latest.value = page.items.find((item) => item.id === id)
      cursor = page.nextCursor || ''
    } while (!latest.value && cursor && !signal.aborted)
  }
  function acceptVersion() {
    version.value = latest.value
    latest.value = undefined
    error.value = ''
  }
  async function submit() {
    if (busy.value || latest.value) return
    const invalid = validate()
    if (invalid) {
      if (invalid.field === 'form') error.value = invalid.message
      else {
        urlError.value = invalid.message
        focusUrl()
      }
      return
    }
    error.value = urlError.value = ''
    busy.value = true
    const body = { ...draft, tags: tags.value }
    try {
      if (version.value) await editSubmission(version.value, body)
      else await createSubmission(body, key)
      if (!signal.aborted) saved()
    } catch (e) {
      if (signal.aborted) return
      urlError.value = urlProblem(e)
      if (urlError.value) {
        busy.value = false
        // 等表单解除禁用后再交给弹窗聚焦，避免浏览器忽略 focus。
        await nextTick()
        focusUrl()
      } else {
        error.value = errorMessage(e)
        if (e instanceof ApiError) {
          if (e.status === 401) session.requireLogin()
          if (e.code === 'IDEMPOTENCY_CONFLICT') key = crypto.randomUUID()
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
