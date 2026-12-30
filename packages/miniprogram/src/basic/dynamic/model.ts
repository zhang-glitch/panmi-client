import * as api from '../api'
import { copyFeedback, message, type Render } from '../state'

export const initial = {
  copyStatus: '',
  digits: [] as string[],
  seconds: 0,
  loading: false,
  renewing: false,
  note: '',
  retry: false,
}
const checkInterval = 10000
type Key = { code: string; ticket: string; until: number; identity: number }

export function keyModel(render: Render<Partial<typeof initial>>) {
  const clipboard = copyFeedback((copyStatus) => render({ copyStatus }))
  let version = 0
  let timer: ReturnType<typeof setInterval> | undefined
  let cached: Key | undefined
  let issuing: { identity: number; request: Promise<Key> } | undefined
  let visible = false
  let loading = false
  let checkAt = 0
  let checking = false

  function stop() {
    clipboard.reset()
    version++
    clearInterval(timer)
    loading = checking = false
  }
  function end(note: string, retry = true) {
    stop()
    cached = undefined
    render({ ...initial, note, retry })
  }
  function failure(error: unknown) {
    end(message(error), api.active() && !(error instanceof api.ApiError && error.status === 403))
  }
  // 轮询只负责失效通知。网页兑换始终由服务端实时校验。
  async function check(key: Key) {
    const job = version
    checking = true
    try {
      const result = await api.checkDynamicKey(key.ticket)
      if (job !== version) return
      if (!result.active) return end('密钥已使用或已更新')
      checkAt = Date.now() + checkInterval
    } catch (error) {
      if (job === version) failure(error)
    } finally {
      if (job === version) checking = false
    }
  }
  function tick() {
    if (!cached || !visible) return
    if (cached.identity !== api.identity()) return end('请返回「我的」重新登录', false)
    const now = Date.now()
    const seconds = Math.ceil((cached.until - now) / 1000)
    if (seconds <= 0) {
      cached = undefined
      void refresh(true)
      return
    }
    render({ seconds })
    if (!checking && now >= checkAt) void check(cached)
  }
  // 发码会替换同账号的旧码。短暂切后台后复用进行中的发码，防止重复签发、乱序覆盖。
  function issue(identity: number) {
    if (issuing?.identity === identity) return issuing.request
    const start = Date.now()
    const request = api
      .newDynamicKey()
      .then(({ code, ticket, expiresIn }) => ({
        code,
        ticket,
        until: start + expiresIn * 1000,
        identity,
      }))
      .finally(() => {
        if (issuing?.request === request) issuing = undefined
      })
    issuing = { identity, request }
    return request
  }
  async function refresh(renewing = false) {
    if (!visible || loading) return
    stop()
    if (!api.active()) return end('请返回「我的」登录后再获取密钥', false)
    const job = version
    const identity = api.identity()
    loading = true
    render({ ...initial, loading: true, renewing })
    try {
      // 前台恢复只核对一次。在等待期间跨过过期点时，直接续签，避免在 loading 内递归刷新。
      if (cached && cached.until > Date.now() && cached.identity === identity) {
        const { active } = await api.checkDynamicKey(cached.ticket)
        if (job !== version) return
        if (!active && cached.until > Date.now()) return end('密钥已使用或已更新')
      }
      if (!cached || cached.until <= Date.now() || cached.identity !== identity) {
        const key = await issue(identity)
        if (job !== version) return
        cached = key
      }
      if (identity !== api.identity()) return end('请返回「我的」重新登录', false)
      const now = Date.now()
      const seconds = Math.ceil((cached.until - now) / 1000)
      if (seconds <= 0) return end('密钥已过期，请重新获取')
      loading = false
      checkAt = now + checkInterval
      render({ ...initial, digits: cached.code.split(''), seconds })
      timer = setInterval(tick, 1000)
    } catch (error) {
      if (job === version) failure(error)
    }
  }
  return {
    show() {
      visible = true
      return refresh(!!cached && cached.identity === api.identity())
    },
    hide() {
      visible = false
      stop()
      render(initial)
    },
    dispose() {
      visible = false
      stop()
      cached = undefined
    },
    refresh,
    copyKey() {
      if (
        visible &&
        !loading &&
        cached &&
        cached.identity === api.identity() &&
        cached.until > Date.now()
      )
        clipboard.copy(cached.code)
    },
  }
}
