import { onActivated, onDeactivated, ref, watch, type Ref } from 'vue'

const preload = 240

// 触底按钮始终保留手动操作。弹出详情、切换条件、进入重试后忽略已排队的旧通知。
export function useAutoPage(
  button: Readonly<Ref<HTMLElement | null | undefined>>,
  next: () => void,
  paused = () => false,
) {
  const active = ref(true)
  onActivated(() => (active.value = true))
  onDeactivated(() => (active.value = false))
  watch([button, active, paused], ([el, visible, blocked], _, cleanup) => {
    if (!el || !visible || blocked || typeof IntersectionObserver === 'undefined') return
    let disposed = false
    const observer = new IntersectionObserver(
      (entries) => {
        if (disposed || button.value !== el || !active.value || paused()) return
        if (!entries[entries.length - 1]?.isIntersecting) return
        // 快速触底又反向滑走时，排队的相交事件已经过期。
        const rect = el.getBoundingClientRect()
        if (rect.bottom >= 0 && rect.top <= window.innerHeight + preload) next()
      },
      { rootMargin: `0px 0px ${preload}px` },
    )
    observer.observe(el)
    cleanup(() => {
      disposed = true
      observer.disconnect()
    })
  })
}
