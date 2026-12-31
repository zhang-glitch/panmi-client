import { nextTick, onScopeDispose, watch } from 'vue'
import type { useSearchResults } from './useSearchResults'

function searchTop() {
  const bar =
    document.querySelector('.results > .search-renew') ?? document.querySelector('.search-toolbar')
  return Math.max(0, bar?.getBoundingClientRect().bottom ?? 0)
}

export function revealTitle(title: HTMLElement) {
  const rect = title.getBoundingClientRect()
  if (rect.top < searchTop() || rect.bottom > window.innerHeight - 80)
    title.scrollIntoView({ block: 'center' })
}

export function useSearchReturn(results: ReturnType<typeof useSearchResults>) {
  const { rows, cursor, load, error, expired } = results
  let revision = 0
  let wake: (() => void) | undefined
  let interaction: AbortController | undefined
  // 前进到同一条详情不会再触发点击，只给当前搜索页保留一次内存定位。
  let last: { id: string; top: number; count: number; y?: number } | undefined
  let release: (() => void) | undefined
  function releaseFocus() {
    release?.()
    release = undefined
  }
  // 只观察当前获得焦点的标题。主动滚走后不拉回，手机地址栏伸缩也不重定位。
  function trackFocus(event: FocusEvent) {
    releaseFocus()
    const title = event.target as HTMLElement
    let width = window.innerWidth
    let visible = true
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? undefined
        : new IntersectionObserver((entries) => {
            visible = entries[entries.length - 1].isIntersecting
          })
    observer?.observe(title)
    function resize() {
      if (width === window.innerWidth) return
      width = window.innerWidth
      if (visible && document.activeElement === title) revealTitle(title)
    }
    window.addEventListener('resize', resize)
    release = () => {
      observer?.disconnect()
      window.removeEventListener('resize', resize)
    }
  }
  function stopRestore() {
    interaction?.abort()
    interaction = undefined
    wake?.()
    revision++
  }
  function cancel() {
    stopRestore()
    releaseFocus()
  }
  // 用户已开始浏览或输入，只放弃历史定位，不中断搜索、补齐或用户触发的分页。
  function takeOver() {
    stopRestore()
    last = undefined
    history.replaceState({ ...history.state, searchAnchor: null }, '')
  }
  onScopeDispose(cancel)

  function remember(id: string) {
    // 当前历史条目只留公开资源定位信息。列表和游标仅存在 KeepAlive 内存中。
    const y = document.getElementById('search-result-' + id)?.getBoundingClientRect().top
    const anchor = { id, count: rows.value.length, top: window.scrollY, y }
    history.replaceState({ ...history.state, searchAnchor: anchor }, '')
  }

  async function restore(refresh: boolean, retain = false) {
    stopRestore()
    const current = revision
    if (refresh || (last && history.state?.forward !== '/resource/' + encodeURIComponent(last.id)))
      last = undefined
    const anchor = history.state?.searchAnchor ?? last
    if (anchor) {
      interaction = new window.AbortController()
      const options = { signal: interaction.signal, capture: true, passive: true }
      for (const event of ['input', 'keydown', 'pointerdown', 'touchmove', 'wheel', 'click'])
        window.addEventListener(event, takeOver, options)
      // 忽略路由切换和首屏布局产生的滚动，仅在等待补齐时监听额外的滚动方式。
      window.addEventListener(
        'scroll',
        () => {
          if (results.waiting.value) takeOver()
        },
        { signal: interaction.signal, passive: true },
      )
    }
    if (refresh) await load(true, retain)
    else if (expired() && !results.loading.value) {
      if (rows.value.length) void results.renew()
      else await load(true)
    }
    if (!anchor) return
    // 仅整页重载等丢失内存列表的情形需要补页，找到目标就停。
    while (
      refresh &&
      current === revision &&
      !error.value &&
      cursor.value &&
      rows.value.length < anchor.count
    ) {
      if (results.hasPagedRow(anchor.id)) break
      // 空续页仍会签发新游标。与触底加载共用等待状态，由进度变化唤醒，取消时释放监听。
      if (results.waiting.value) {
        if (!results.running.value) break
        await new Promise<void>((resolve) => {
          const stop = watch([results.waiting, results.running], () => wake?.())
          wake = () => {
            stop()
            wake = undefined
            resolve()
          }
        })
        continue
      }
      const previous = cursor.value
      await load()
      if (previous === cursor.value) break
    }
    await nextTick()
    if (current !== revision) return
    stopRestore()
    const button = document.getElementById('search-result-' + anchor.id)
    last = button ? anchor : undefined
    if (button) {
      window.scrollTo(0, anchor.top)
      button.focus({ preventScroll: true })
      const rect = button.getBoundingClientRect()
      const y = anchor.y ?? rect.top
      if (y < searchTop() || y + rect.height > window.innerHeight - 80)
        button.scrollIntoView({ block: 'center' })
      else if (Math.abs(rect.top - y) > 1) window.scrollTo(0, window.scrollY + rect.top - y)
    }
    history.replaceState({ ...history.state, searchAnchor: null }, '')
  }
  return { remember, restore, cancel, trackFocus, releaseFocus }
}
