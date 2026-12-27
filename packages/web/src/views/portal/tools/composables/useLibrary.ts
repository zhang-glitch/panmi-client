import { onDeactivated, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { useSessionStore } from '@/stores/session'
import { adminTools, type ReviewItem } from '@/api/admin/review'
import { getOwnSubmission, type Submission, type ToolInput } from '@/api/tools'
import { errorMessage } from '@/api/http'
import type { useToolsCatalog } from './useToolsCatalog'

export type LibraryAction = 'edit' | 'delete' | 'hide'
export const tabs = [
  { id: 'all', label: '全部工具', icon: 'tools' },
  { id: 'favorites', label: '我的收藏', icon: 'heart' },
  { id: 'submissions', label: '我的投稿', icon: 'edit' },
] as const
type Tab = (typeof tabs)[number]['id']
export function useLibrary(catalog: ReturnType<typeof useToolsCatalog>) {
  const session = useSessionStore()
  const tab = ref<Tab>('all')
  const author = shallowRef<Submission>()
  const selected = shallowRef<{ entry: ReviewItem; action: LibraryAction }>()
  const notice = ref('')
  const failure = ref('')
  const fetching = ref('')
  let controller: AbortController | undefined
  let intent: Tab | undefined
  function select(next: Tab) {
    if (next !== 'all' && !session.user) {
      intent = next
      session.login = true
      return
    }
    close()
    tab.value = next
    failure.value = ''
  }
  watch(
    () => session.login,
    (open) => {
      if (!open) {
        if (intent && session.user) select(intent)
        intent = undefined
      }
    },
  )
  function close() {
    controller?.abort()
    fetching.value = ''
    selected.value = author.value = undefined
  }
  watch(
    [() => session.user?.id, () => session.user?.role],
    () => {
      close()
      tab.value = 'all'
      notice.value = failure.value = ''
    },
    { flush: 'sync' },
  )
  onDeactivated(() => {
    close()
    intent = undefined
  })
  onScopeDispose(close)
  // 切换筛选时取消仍在读取的管理稿件，防止旧工具弹窗突然出现在新结果上。
  watch(
    [catalog.keyword, catalog.category, catalog.selectedTags, catalog.sort],
    () => {
      if (fetching.value) close()
      failure.value = ''
    },
    { flush: 'sync' },
  )

  // 卡片只含公开版本。点操作时再按身份取最新稿和版本号，避免覆盖别人的修改。
  async function manage(id: string, action: LibraryAction) {
    close()
    controller = new AbortController()
    const { signal } = controller
    fetching.value = id
    failure.value = ''
    try {
      if (session.isAdmin) {
        const result = await adminTools({ id, status: '', visible: '', keyword: '' }, '', signal)
        if (signal.aborted) return
        const entry = result.items.find((row) => row.id === id)
        if (entry?.visible) selected.value = { entry, action }
      } else {
        const result = await getOwnSubmission(id, signal)
        if (signal.aborted) return
        author.value = result.items.find((row) => row.id === id)
      }
      if (!author.value && !selected.value) failure.value = '工具状态已变化，请刷新列表后重试'
    } catch (e) {
      if (!signal.aborted) failure.value = errorMessage(e)
    } finally {
      if (!signal.aborted) fetching.value = ''
    }
  }
  function changed(message: string, updated?: ToolInput, success?: boolean) {
    const { entry, action } = selected.value!
    close()
    notice.value = message
    const { rows, refresh, keyword, category, selectedTags, total, cursor, sort } = catalog
    // 分组预览移除一张后需要补位，改分类后也需同步各组总数。
    if (catalog.grouped.value) return refresh()
    const group = catalog.counts.value?.find((item) => item.category === entry.approved?.category)
    if (success && group && updated?.category !== group.category) {
      group.total--
      const destination = catalog.counts.value!.find((item) => item.category === updated?.category)
      if (destination) destination.total++
      else if (updated) catalog.counts.value!.push({ category: updated.category, total: 1 })
    }
    // 仅当编辑改变筛选结果或排序、分页锚点已失效时才重查列表。
    if (action === 'edit') {
      if (
        !updated ||
        keyword.value ||
        category.value ||
        selectedTags.value.length ||
        sort.value !== 'latest'
      )
        return refresh()
      const row = rows.value.find((item) => item.id === entry.id)
      if (!row) return refresh()
      Object.assign(row, updated)
    } else if (success && cursor.value !== entry.id) {
      rows.value = rows.value.filter((row) => row.id !== entry.id)
      if (total.value) total.value--
    } else refresh()
  }
  return { tab, select, selected, author, notice, failure, fetching, manage, close, changed }
}
