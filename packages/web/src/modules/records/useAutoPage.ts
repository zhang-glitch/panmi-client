import { onActivated, onDeactivated, ref, watch, type Ref } from 'vue'

const preload = 240

// 以实际滚动容器为准。弹窗和消息面板的底部可能远在页面底部之前。
export function useAutoPage(
  target: Readonly<Ref<HTMLElement | null | undefined>>,
  next: () => void,
  paused: () => boolean,
) {
  const active = ref(true)
  onActivated(() => (active.value = true))
  onDeactivated(() => (active.value = false))
  watch([target, active, paused], ([el, visible, blocked], _, cleanup) => {
    if (!el || !visible || blocked || typeof IntersectionObserver === 'undefined') return
    const root = el.closest('dialog, .message-panel')
    let disposed = false
    const observer = new IntersectionObserver(
      (entries) => {
        if (disposed || target.value !== el || !active.value || paused()) return
        if (!entries[entries.length - 1]?.isIntersecting) return
        // 快速触底又反向滑走时，排队的相交事件已经过期。
        const rect = el.getBoundingClientRect()
        const bounds = root?.getBoundingClientRect()
        const top = bounds?.top ?? 0
        const bottom = bounds?.bottom ?? window.innerHeight
        if (rect.bottom >= top && rect.top <= bottom + preload) next()
      },
      { root, rootMargin: `0px 0px ${preload}px` },
    )
    observer.observe(el)
    cleanup(() => {
      disposed = true
      observer.disconnect()
    })
  })
}
