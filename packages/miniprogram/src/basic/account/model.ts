import { confirmLogout, readAvatar } from './profile'
import * as api from '../api'
import { attempt, message, type Render } from '../state'
import { local } from '../../config'
export const initial = {
  loginLabel: local?.label ?? '微信登录',
  switchLabel: local?.switchLabel ?? '',
  nickname: '',
  avatar: '',
  avatarPath: '',
  editing: false,
  logged: false,
  allowKey: false,
  balance: 0,
  signedToday: false,
  points: 0,
  ready: false,
  signing: false,
  busy: false,
  error: '',
  notice: '',
  code: '',
  panel: false,
  resume: '',
}

export function accountModel(render: Render<Partial<typeof initial>>, onSigned: () => void) {
  let serial = 0,
    state = { ...initial }
  let freshUntil = 0
  let resetAt = 0
  let resetTimer: ReturnType<typeof setTimeout> | undefined
  let walletVersion = api.walletRevision()
  let retained = false
  let confirming = false
  let unsubscribe: (() => void) | undefined
  const claim = attempt(),
    sign = attempt()
  // 零点只解除昨日的签到禁用状态，保留正在编辑的资料和兑换码。实际发奖仍由服务端判定。
  function scheduleReset() {
    clearTimeout(resetTimer)
    if (state.signedToday) {
      resetTimer = setTimeout(() => paint({ signedToday: false }), Math.max(0, resetAt - Date.now()))
    }
  }
  function paint(changes: Partial<typeof initial>) {
    // 只传变化字段，余额更新时无需重新发送头像或重建资料区。
    const patch = { ...changes }
    for (const key of Object.keys(patch) as (keyof typeof initial)[]) {
      if (patch[key] === state[key]) delete patch[key]
    }
    if (Object.keys(patch).length) {
      state = { ...state, ...patch }
      // 子页的失效响应可能比返回动画更晚。只要仍持有私人资料，就继续监听会话变化。
      if (patch.logged !== undefined) {
        unsubscribe?.()
        if (state.logged) {
          unsubscribe = api.onSessionChange(() => {
            paint(retained ? initial : { ...initial, ready: true, notice: '登录状态已变化，请重新登录' })
          })
        }
      }
      render(patch)
    }
    // 跨日返回时，两天均已签到也要用新截止时间替换昨日的定时器。
    if (changes.signedToday !== undefined) scheduleReset()
  }
  async function read(notice = '', background = false) {
    const step = ++serial
    if (!api.active()) return paint({ ...initial, ready: true, notice })
    const identity = api.identity()
    const version = api.walletRevision()
    const day = api.nextSigninReset()
    // 微信登录后还需读取资料，沿用访客页上的按钮反馈，换号时仍清空旧资料。
    const loggingIn = state.ready && !state.logged && state.busy
    if (!background && !state.editing && !loggingIn) paint({ ...initial, busy: true })
    try {
      const [user, wallet, cfg] = await Promise.all([api.me(), api.balance(), api.config()])
      if (step === serial) {
        walletVersion = version
        resetAt = day
        freshUntil = Math.min(Date.now() + 60_000, resetAt)
        paint({
          ...initial,
          ready: true,
          nickname: user.nickname,
          avatar: user.avatar ?? '',
          logged: true,
          allowKey: !local && user.role === 'user',
          balance: wallet.balance,
          signedToday: wallet.signedToday,
          points: cfg.points?.signin ?? 0,
          resume: api.pending(),
          notice,
        })
      }
    } catch (error) {
      // 会话变化时监听器已清空资料，不能再回填旧请求的错误。
      if (step !== serial || (background && identity !== api.identity())) return
      if (background)
        return paint({ notice: '同步失败，当前显示上次的资料' })
      paint({ ...initial, error: message(error), notice })
    }
  }
  async function act(kind: 'login' | 'logout' | 'sign' | 'redeem') {
    if (state.busy || confirming || (kind === 'sign' && state.signedToday)) return
    const step = ++serial
    if (kind === 'logout') {
      const identity = api.identity()
      confirming = true
      try {
        if (!(await confirmLogout()) || step !== serial || identity !== api.identity()) return
      } finally {
        confirming = false
      }
    }
    const code = state.code.trim()
    if (kind === 'redeem' && !/^[a-zA-Z0-9-]{1,50}$/.test(code))
      return paint({ notice: '请填写有效兑换码' })
    paint({ busy: true, signing: kind === 'sign', notice: '' })
    let notice = ''
    try {
      if (kind === 'login') await api.signIn(() => step === serial)
      if (kind === 'logout') {
        claim.clear()
        sign.clear()
        paint({ ...initial, busy: true })
        await api.logout()
      }
      if (kind === 'sign') {
        await api.signin(sign.key('sign:' + api.nextSigninReset()))
        sign.clear()
      }
      if (kind === 'redeem') {
        const result = await api.redeem(code, claim.key(code.toUpperCase()))
        claim.clear()
        notice = '兑换成功，积分 +' + result.delta
      }
      if (step !== serial) return
      if (kind === 'sign') onSigned()
      if (kind === 'sign' || kind === 'redeem') {
        // 交易已经成功，关闭表单。余额刷新失败时只重读资料，不再次提交。
        paint({ panel: false, code: '', notice })
        try {
          const day = api.nextSigninReset()
          const wallet = await api.balance()
          if (step === serial) {
            resetAt = day
            paint({ ...wallet, busy: false, signing: false })
          }
        } catch (error) {
          if (step === serial) paint({ ...initial, notice, error: message(error) })
        }
        return
      }
      await read(notice)
    } catch (error) {
      if (step !== serial) return
      // 同一幂等键与服务端记录冲突时，只在用户下次确认时换键。
      if (error instanceof api.ApiError && error.code === 'IDEMPOTENCY_CONFLICT') {
        if (kind === 'sign') sign.clear()
        if (kind === 'redeem') claim.clear()
      }
      const notice = kind === 'logout' ? '已退出本机，服务端注销未确认' : message(error)
      if (!api.active()) return paint({ ...initial, ready: true, notice })
      paint({ busy: false, signing: false, notice })
    }
  }
  async function save(value: string) {
    if (state.busy || !state.editing) return
    const nickname = value.trim()
    if (!nickname) return paint({ notice: '请填写昵称' })
    const step = ++serial
    const identity = api.identity()
    paint({ busy: true, notice: '' })
    try {
      const avatar = state.avatarPath ? await readAvatar(state.avatarPath) : undefined
      // 离开页面或切换账号后，不能提交上一个人的临时头像。
      if (step !== serial || identity !== api.identity()) return
      await api.saveProfile(nickname, avatar)
      if (step === serial) await read('资料已保存')
    } catch (error) {
      if (step !== serial) return
      if (!api.active()) return paint({ ...initial, ready: true, notice: message(error) })
      paint({ busy: false, notice: message(error) })
    }
  }
  return {
    read,
    show() {
      // 游客可能在资源详情完成登录，不能继续沿用访客页面。
      const reuse = retained && state.ready && state.logged === api.active()
      retained = false
      if (!reuse) return read()
      // 短时间往返不发请求、不调用 setData。停留较久时在原页面上更新。
      if (!state.logged) return
      scheduleReset()
      if (state.resume !== api.pending()) paint({ resume: api.pending() })
      if (walletVersion !== api.walletRevision() || Date.now() >= freshUntil) return read('', true)
    },
    save,
    edit() {
      if (state.busy) return
      ++serial
      paint({ editing: true, notice: '' })
    },
    chooseAvatar(avatarPath: string) {
      paint({ avatarPath, notice: '' })
    },
    act,
    hide(keep = false) {
      ++serial
      clearTimeout(resetTimer)
      retained = keep && state.ready && !state.busy && !state.editing && !state.panel
      if (!retained) paint(initial)
    },
    open() {
      if (state.busy) return
      ++serial
      paint({ panel: true, notice: '' })
    },
    close() {
      if (state.busy) return
      paint({ panel: false, editing: false, avatarPath: '', notice: '', code: '' })
    },
    input(code: string) {
      paint({ code, notice: '' })
    },
    resume() {
      api.returnTo('')
      return state.resume
    },
  }
}
