import {
  inject,
  onActivated,
  onDeactivated,
  ref,
  useTemplateRef,
  watchEffect,
  watchPostEffect,
  type InjectionKey,
} from 'vue'

// 门户配置是页面的附属请求。当前内容区已有加载或失败提示时，不再追加配置错误。
export const pageRequests: InjectionKey<{ active: Set<symbol>; retryConfig: () => void }> = Symbol()

export function useLoadingRoom(fill: () => boolean | undefined, failure = false, standalone = false) {
  const root = useTemplateRef<HTMLElement>('root')
  const scope = inject(pageRequests, null)
  const visible = ref(true)
  onActivated(() => (visible.value = true))
  onDeactivated(() => (visible.value = false))
  if (scope && !standalone) {
    const id = Symbol()
    watchEffect((cleanup) => {
      if (!visible.value || !(failure || fill())) return
      scope.active.add(id)
      cleanup(() => scope.active.delete(id))
    })
  }

  // 首屏从当前内容列的实际起点算起。筛选换行、横竖屏切换和底部安全区都会影响可用高度。
  watchPostEffect((cleanup) => {
    const el = root.value
    if (!visible.value || !fill() || !el || el.closest('dialog, [role="dialog"]')) return
    const nav = document.getElementById('bottom')
    const viewport = window.visualViewport
    const measure = () => {
      const top = Math.max(0, el.getBoundingClientRect().top)
      const bottom = nav?.offsetHeight ?? 0
      const height = viewport?.height ?? window.innerHeight
      // 以可视窗口中线为目标。上方已有的标题和筛选用等量底部留白抵消。
      // 短屏给提示行保留最多 192px 的居中空间，避免紧贴筛选或被底栏遮住。
      const inset = Math.max(0, Math.min(top, height - bottom - top - 192))
      el.style.setProperty('--loading-offset', top + bottom + 'px')
      el.style.setProperty('--loading-height', height + 'px')
      el.style.setProperty('--loading-inset', inset + 'px')
    }
    measure()
    // 加载区高度会影响被观察的 body，推迟到下一帧写入，避免同帧重复触发布局。
    let frame = 0
    function scheduleMeasure() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleMeasure)
    observer?.observe(document.body)
    if (nav) observer?.observe(nav)
    window.addEventListener('resize', measure)
    viewport?.addEventListener('resize', measure)
    window.addEventListener('scroll', scheduleMeasure)
    cleanup(() => {
      observer?.disconnect()
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('resize', measure)
      viewport?.removeEventListener('resize', measure)
      window.removeEventListener('scroll', scheduleMeasure)
      el.style.removeProperty('--loading-offset')
      el.style.removeProperty('--loading-height')
      el.style.removeProperty('--loading-inset')
    })
  })

  return scope
}
