import { ref, shallowRef } from 'vue'
import { adminTools, type ToolFilters, type ReviewItem } from '@/api/admin/review'
import { useRecords } from '@/modules/records/useRecords'
import type { Decision } from './useDecision'

export function useReviewList() {
  const keyword = ref('')
  const status = ref<ToolFilters['status']>('')
  const visible = ref<ToolFilters['visible']>('')
  const selected = shallowRef<{ entry: ReviewItem; action: Decision }>()
  const notice = ref('')
  // 续页沿用已提交的搜索条件，避免输入到一半时拼接不同查询的结果。
  let applied = ''
  const pendingCount = ref<number>()
  const list = useRecords(async (cursor, signal) => {
    const page = await adminTools(
      { status: status.value, visible: visible.value, keyword: applied },
      cursor,
      signal,
    )
    if (!signal.aborted && !cursor) pendingCount.value = page.pendingCount
    return page
  })
  function search() {
    applied = keyword.value
    notice.value = ''
    list.refilter()
  }
  function resetFilters() {
    visible.value = ''
    status.value = ''
    keyword.value = ''
    search()
  }
  function filter(key: ToolFilters['status']) {
    status.value = key
    search()
  }
  function choose(entry: ReviewItem, action: Decision) {
    selected.value = { entry, action }
    notice.value = ''
  }
  function reload(message: string) {
    selected.value = undefined
    notice.value = message
    list.refilter()
  }
  return {
    pendingCount,
    keyword,
    status,
    visible,
    list,
    search,
    selected,
    notice,
    choose,
    reload,
    filter,
    resetFilters,
  }
}
