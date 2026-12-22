import { nextTick, onScopeDispose } from 'vue'
import type { useSearchResults } from './useSearchResults'

export function useSearchReturn(results: ReturnType<typeof useSearchResults>) {
  const { rows, cursor, load, error, expired } = results
  let revision = 0
  function cancel() {
    revision++
  }
  onScopeDispose(cancel)

  function remember(id: string, title = false) {
    // 当前历史条目只留公开资源定位信息。列表和游标仅存在 KeepAlive 内存中。
    const anchor = { id, title, count: rows.value.length, top: window.scrollY }
    history.replaceState({ ...history.state, searchAnchor: anchor }, '')
  }

  async function restore(refresh: boolean, retain = false) {
    const current = ++revision
    const anchor = history.state?.searchAnchor
    if (refresh || (expired() && !results.loading.value)) await load(true, retain)
    if (!anchor) return
    // 详情刷新或身份改变后，按原批次有界重查。切换筛选立即停止，不抢新页面焦点。
    while (current === revision && !error.value && cursor.value && rows.value.length < anchor.count) {
      const previous = cursor.value
      await load()
      if (previous === cursor.value) break
    }
    await nextTick()
    if (current !== revision || error.value) return
    const button = Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        anchor.title ? '.result-title[data-resource]' : '.detail[data-resource]',
      ),
    ).find((el) => el.dataset.resource === anchor.id)
    if (button) {
      window.scrollTo(0, anchor.top)
      button.focus({ preventScroll: true })
      const rect = button.getBoundingClientRect()
      if (rect.top < 150 || rect.bottom > window.innerHeight - 80)
        button.scrollIntoView({ block: 'center' })
    }
    history.replaceState({ ...history.state, searchAnchor: null }, '')
  }
  return { remember, restore, cancel }
}
