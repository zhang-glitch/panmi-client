import { ref, watch } from 'vue'
import { useSessionStore } from '@/stores/session'
import { errorMessage } from '@/api/http'
import { createScene, pollScene } from '@/api/auth'

/** 每张二维码独占一条串行轮询链。刷新和关闭时同时清理定时器与在途请求。 */
export function useLoginScene() {
  const session = useSessionStore()
  const qr = ref('')
  const error = ref('')
  const attempt = ref(0)

  watch(
    attempt,
    async (_, __, cleanup) => {
      const controller = new AbortController()
      const { signal } = controller
      let timer: number
      cleanup(() => {
        controller.abort()
        window.clearTimeout(timer)
      })
      error.value = ''
      qr.value = ''
      try {
        const scene = await createScene(signal)
        if (signal.aborted) return
        qr.value = scene.qrUrl
        const expires = Date.parse(scene.expiresAt)
        const interval = Math.max(1000, scene.pollAfterMs)

        function schedule() {
          const remaining = expires - Date.now()
          if (!Number.isFinite(remaining) || remaining <= 0) {
            error.value = '二维码已过期'
            return
          }
          timer = window.setTimeout(poll, Math.min(interval, remaining))
        }

        async function poll() {
          if (Date.now() >= expires) {
            error.value = '二维码已过期'
            return
          }
          try {
            const { status } = await pollScene(scene.scene, signal)
            if (signal.aborted) return
            if (status === 'waiting') return schedule()
            if (status === 'confirmed') {
              await session.identify(signal)
              if (signal.aborted) return
              if (session.user) session.login = false
              else error.value = '登录状态未能恢复'
            } else error.value = status === 'expired' ? '二维码已过期' : '已取消登录'
          } catch (e) {
            if (!signal.aborted) error.value = errorMessage(e)
          }
        }
        schedule()
      } catch (e) {
        if (!signal.aborted) error.value = errorMessage(e)
      }
    },
    { immediate: true },
  )

  return { qr, error, retry: () => attempt.value++ }
}
