import type { RecentPage } from '@/stores/accountCache'
import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import { ApiError, type Page } from '@panmi/shared'
import { errorMessage } from '@/api/http'
import { useSessionStore } from '@/stores/session'
import { cursorGuard, pageItems } from './cursorGuard'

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
  const paged = ref(!!saved?.paged)
  const advance = cursorGuard()
  const unique = pageItems<T>(saved?.nextCursor ? saved.items : undefined)
  const replacing = computed(() => loading.value && !!rows.value.length && !cursor.value)
  let controller = new AbortController()
  onScopeDispose(() => controller.abort())

  async function load() {
    if (loading.value || controller.signal.aborted) return
    const { signal } = controller
    const save = recent?.writer(query?.())
    loading.value = true
    error.value = ''
    try {
      const result = await fetchPage(cursor.value, signal)
      if (signal.aborted) return
      // 异常的是下一页凭证，当前响应中的新记录仍可展示，但不缓存失效游标。
      const items = unique(result.items, !cursor.value, result.nextCursor)
      if (!cursor.value) rows.value = items
      else if (items.length) rows.value = rows.value.concat(items)
      paged.value = !!cursor.value
      cursor.value = advance(cursor.value, result.nextCursor)
      save?.({ items: rows.value, nextCursor: cursor.value, paged: paged.value })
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
    if (controller.signal.aborted) return
    controller.abort()
    controller = new AbortController()
    loading.value = false
    if (!retain) rows.value = []
    paged.value = false
    cursor.value = ''
    return load()
  }

  const reset = () => restart(false)
  const refilter = () => restart(true)
  // 只在失败后允许无游标重试，避免末页迟到的滚动回调把已有记录替换成首页。
  function next() {
    if (cursor.value) return load()
    if (error.value) return refilter()
  }
  if (!saved) void load()
  return { rows, loading, replacing, error, cursor, paged, next, reset, refilter }
}
