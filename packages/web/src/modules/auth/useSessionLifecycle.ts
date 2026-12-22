import { onScopeDispose, ref, watch } from 'vue'
import { withCancellation } from '@/api/cancellation'
import { bindSession } from '@/api/http'
import { useSessionStore } from '@/stores/session'

export function useSessionLifecycle() {
  const session = useSessionStore()
  const generation = ref(0)
  watch(
    [() => session.user?.id, () => session.user?.role],
    ([id], [previous], cleanup) => {
      // 退出、换人或降权时销毁旧布局（含 KeepAlive、草稿及弹层）。
      // 游客登录保留当前路由和页面内意图，不读取外部 redirect，也不重放写操作。
      if (previous) generation.value++
      if (!id) return
      const controller = new AbortController()
      bindSession({ signal: controller.signal, expire: session.expire })
      cleanup(() => {
        controller.abort()
        bindSession()
      })
    },
    { flush: 'sync' },
  )

  let version = 0
  const root = document.documentElement
  async function verify() {
    const current = ++version
    // 在进入后台时就遮住私人内容，包括传送到 body 的弹窗。回到前台先核实 Cookie。
    if (session.user) {
      root.setAttribute('data-checking-session', '')
      if (document.hidden) return
      await withCancellation([], 10000, (signal) => session.identify(signal))
    }
    if (current === version) root.removeAttribute('data-checking-session')
  }
  document.addEventListener('visibilitychange', verify)
  onScopeDispose(() => {
    document.removeEventListener('visibilitychange', verify)
    root.removeAttribute('data-checking-session')
  })
  session.identify()
  return generation
}
