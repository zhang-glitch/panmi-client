import { nextTick, onActivated, onDeactivated, ref, watch, type Ref } from 'vue'

const margin = 480
const preload = 1200
export const rootMargin = `${preload}px 0px`
export function nearViewport(rect: DOMRectReadOnly) {
  return rect.bottom >= -preload && rect.top <= window.innerHeight + preload
}

// IntersectionObserver 的通知可能晚于绘制。列表跳过预渲染区时，滚动事件先还原落点。
const restoreBlock = new WeakMap<Element, () => void>()
export function registerBlock(container: Element, restore: () => void) {
  restoreBlock.set(container, restore)
  return () => restoreBlock.delete(container)
}

function coverViewport(el: HTMLElement) {
  const children = el.children
  let lo = 0
  let hi = children.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (children[mid].getBoundingClientRect().bottom < -margin) lo = mid + 1
    else hi = mid
  }
  const end = window.innerHeight + margin
  for (let i = lo; i < children.length; i++) {
    const block = children[i]
    if (block.getBoundingClientRect().top > end) break
    restoreBlock.get(block)?.()
  }
}

// 按实际列表宽度失效，忽略续页、地址栏和软键盘造成的高度变化。
// 横竖屏切换时，重新测量视口上方占位块后只补偿浏览器未自行校正的差值。
export function useVirtualLayout(root: Readonly<Ref<HTMLElement | null>>, enabled: () => boolean) {
  const layout = ref(0)
  const active = ref(true)
  onActivated(() => (active.value = true))
  onDeactivated(() => (active.value = false))
  watch(
    [root, enabled, active],
    ([el, long, visible], _, cleanup) => {
      if (!el || !long || !visible || typeof IntersectionObserver === 'undefined') return
      let y = window.scrollY
      function scroll() {
        // 普通滑动交给观察器。即使通知被延迟，每移动半个缓冲区也主动检查一次。
        if (Math.abs(window.scrollY - y) < margin / 2) return
        y = window.scrollY
        if (el?.isConnected) coverViewport(el)
      }
      // KeepAlive 激活时路由还没有恢复滚动位置，等定位完成后再检查首帧。
      const frame = requestAnimationFrame(() => {
        if (el.isConnected) coverViewport(el)
      })
      window.addEventListener('scroll', scroll, { passive: true })
      cleanup(() => {
        cancelAnimationFrame(frame)
        window.removeEventListener('scroll', scroll)
      })
    },
    { flush: 'post' },
  )
  if (typeof ResizeObserver === 'undefined') return layout
  watch(
    root,
    (el, _, cleanup) => {
      if (!el) return
      let width = el.clientWidth
      const resize = new ResizeObserver(() => {
        if (!el.isConnected || !el.clientWidth || width === el.clientWidth) return
        width = el.clientWidth
        if (!el.querySelector('[data-compact]')) return
        const anchor = Array.from(el.children).find((node) => {
          const rect = node.getBoundingClientRect()
          return rect.bottom > 0 && rect.top < window.innerHeight
        })
        const top = anchor?.getBoundingClientRect().top
        layout.value++
        nextTick(() => {
          if (!anchor?.isConnected || top === undefined) return
          const delta = anchor.getBoundingClientRect().top - top
          if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' })
        })
      })
      resize.observe(el)
      cleanup(() => resize.disconnect())
    },
    { flush: 'post' },
  )
  return layout
}
