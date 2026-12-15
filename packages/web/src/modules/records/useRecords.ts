import { onScopeDispose, ref, shallowRef } from 'vue'
import { ApiError, type Page } from '@panmi/shared'
import { errorMessage } from '@/api/http'
import { useSessionStore } from '@/stores/session'

/** 每个页面或弹窗独立管理游标列表。切换条件时丢弃迟到的旧响应。 */
export function useRecords<T>(fetchPage: (cursor: string, signal: AbortSignal) => Promise<Page<T>>) {
  const session = useSessionStore()
  const rows = shallowRef<T[]>([])
  const loading = ref(false)
  const error = ref('')
  const cursor = ref('')
  let controller: AbortController
  onScopeDispose(() => controller.abort())

  async function load() {
    if (loading.value) return
    const { signal } = controller
    loading.value = true
    error.value = ''
    try {
      const result = await fetchPage(cursor.value, signal)
      if (signal.aborted) return
      rows.value = rows.value.concat(result.items)
      cursor.value = result.nextCursor || ''
    } catch (e) {
      if (signal.aborted) return
      if (e instanceof ApiError && e.status === 401) session.requireLogin()
      if (e instanceof ApiError && e.code === 'CURSOR_INVALID') cursor.value = ''
      error.value = errorMessage(e)
    } finally {
      if (!signal.aborted) loading.value = false
    }
  }

  function reset() {
    controller?.abort()
    controller = new AbortController()
    loading.value = false
    rows.value = []
    cursor.value = ''
    return load()
  }

  // 续页失败保留已显示的记录。过期游标从第一页重新读取，避免重复拼接。
  function next() {
    return cursor.value ? load() : reset()
  }
  reset()
  return { rows, loading, error, cursor, next, reset }
}
