import { ApiError } from '@panmi/shared'
import { ref, watch } from 'vue'
import { useSessionStore } from '@/stores/session'
import { errorMessage } from '@/api/http'
import { createScene, pollScene } from '@/api/auth'

/** 每张二维码独占一条串行轮询链。刷新和关闭时同时清理定时器与在途请求。 */
export function useLoginScene() {
  const session = useSessionStore()
  const qr = ref('')
  const paused = ref(false)
  const confirming = ref(false)
  const confirmAgain = ref<() => Promise<void>>()
  const error = ref('')
  const attempt = ref(0)
  let stop: () => void
  function imageFailed() {
    stop()
    qr.value = ''
    error.value = '二维码加载失败，请重新获取'
  }

  const stopPolling = watch(
    attempt,
    async (_, __, cleanup) => {
      const controller = new AbortController()
      const { signal } = controller
      let timer: number
      let deadline: number
      stop = () => {
        paused.value = false
        confirming.value = false
        confirmAgain.value = undefined
        controller.abort()
        window.clearTimeout(timer)
        window.clearTimeout(deadline)
      }
      cleanup(stop)
      error.value = ''
      qr.value = ''
      try {
        const scene = await createScene(signal)
        if (signal.aborted) return
        qr.value = scene.qrUrl
        const expires = Date.parse(scene.expiresAt)
        const interval = Math.max(1000, scene.pollAfterMs)

        function expire() {
          stop()
          error.value = '二维码已过期'
        }
        const remaining = expires - Date.now()
        if (!Number.isFinite(remaining) || remaining <= 0) return expire()
        // 失效时间独立于轮询响应，断网导致请求悬挂时也能及时换码。
        deadline = window.setTimeout(expire, remaining)
        function schedule() {
          timer = window.setTimeout(poll, interval)
        }

        async function restore(failure: string) {
          confirming.value = true
          confirmAgain.value = undefined
          await session.identify(signal)
          if (signal.aborted) return
          confirming.value = false
          if (session.user) session.login = false
          else if (session.retryPaused) confirmAgain.value = () => restore(failure)
          else error.value = failure
        }

        async function poll() {
          paused.value = false
          if (Date.now() >= expires) return expire()
          try {
            const { status } = await pollScene(scene.scene, signal)
            if (signal.aborted) return
            if (status === 'waiting') return schedule()
            window.clearTimeout(deadline)
            if (status === 'confirmed') {
              await restore('登录状态未能恢复')
            } else error.value = status === 'expired' ? '二维码已过期' : '已取消登录'
          } catch (e) {
            if (signal.aborted) return
            // 429 表示状态查询尚未执行，保留原来的配对凭证和二维码过期时间。
            if (e instanceof ApiError && e.status === 429) {
              paused.value = true
              timer = window.setTimeout(poll, Math.max(interval, (e.retryAfter || 60) * 1000))
              return
            }
            window.clearTimeout(deadline)
            // 服务器可能已签发 Cookie，但状态响应在途中丢失。先查当前身份，不重放确认或付费操作。
            if (!(e instanceof ApiError) || e.status >= 500) return restore(errorMessage(e))
            error.value = errorMessage(e)
          }
        }
        schedule()
      } catch (e) {
        if (!signal.aborted) error.value = errorMessage(e)
      }
    },
    { immediate: true },
  )

  return {
    qr,
    error,
    paused,
    confirming,
    confirmAgain,
    imageFailed,
    stopPolling,
    retry: () => attempt.value++,
  }
}
