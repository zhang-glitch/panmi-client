import type { RecentPage } from '@/stores/accountCache'
import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import { ApiError, type Page } from '@panmi/shared'
import { errorMessage } from '@/api/http'
import { useSessionStore } from '@/stores/session'

/** 每个页面或弹窗独立管理游标列表。切换条件时丢弃迟到的旧响应。 */
export function useRecords<T>(
  fetchPage: (cursor: string, signal: AbortSignal) => Promise<Page<T>>,
  recent?: RecentPage<T>,
  query?: () => string,
) {
  const session = useSessionStore()
  const saved = recent?.read(query?.())
  const rows = shallowRef<T[]>(saved?.items ?? [])
  const loading = ref(false)
  const error = ref('')
  const cursor = ref(saved?.nextCursor ?? '')
  const replacing = computed(() => loading.value && !!rows.value.length && !cursor.value)
  let controller = new AbortController()
  onScopeDispose(() => controller.abort())

  async function load() {
    if (loading.value) return
    const { signal } = controller
    const save = recent?.writer(query?.())
    loading.value = true
    error.value = ''
    try {
      const result = await fetchPage(cursor.value, signal)
      if (signal.aborted) return
      rows.value = cursor.value ? rows.value.concat(result.items) : result.items
      cursor.value = result.nextCursor || ''
      save?.({ items: rows.value, nextCursor: cursor.value })
    } catch (e) {
      if (signal.aborted) return
      if (!cursor.value) rows.value = []
      if (e instanceof ApiError && e.status === 401) session.requireLogin()
      if (e instanceof ApiError && e.code === 'CURSOR_INVALID') {
        cursor.value = ''
        recent?.clear()
      }

      error.value = errorMessage(e)
    } finally {
      if (!signal.aborted) loading.value = false
    }
  }

  function restart(retain: boolean) {
    controller.abort()
    controller = new AbortController()
    loading.value = false
    if (!retain) rows.value = []
    cursor.value = ''
    return load()
  }

  const reset = () => restart(false)
  const refilter = () => restart(true)
  // 续页失败保留已显示的记录。过期游标从第一页重新读取，避免重复拼接。
  function next() {
    return cursor.value ? load() : refilter()
  }
  if (!saved) void load()
  return { rows, loading, replacing, error, cursor, next, reset, refilter }
}
