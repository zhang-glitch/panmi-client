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
  busy: false,
  error: '',
  notice: '',
  code: '',
  panel: false,
  resume: '',
}

export function accountModel(render: Render<typeof initial>) {
  let serial = 0,
    state = { ...initial }
  const claim = attempt(),
    sign = attempt()
  function paint(changes: Partial<typeof initial>) {
    render((state = { ...state, ...changes }))
  }
  async function read(notice = '') {
    const step = ++serial
    paint({ ...initial, busy: true })
    if (!api.active()) return paint({ busy: false, notice })
    try {
      const [user, wallet, cfg] = await Promise.all([api.me(), api.balance(), api.config()])
      if (step === serial)
        paint({
          nickname: user.nickname,
          avatar: user.avatar ?? '',
          logged: true,
          allowKey: !local && user.role === 'user',
          balance: wallet.balance,
          signedToday: wallet.signedToday,
          points: cfg.points?.signin ?? 0,
          busy: false,
          resume: api.pending(),
          notice,
        })
    } catch (error) {
      if (step === serial) paint({ ...initial, error: message(error), notice })
    }
  }
  async function act(kind: 'login' | 'logout' | 'sign' | 'redeem') {
    if (state.busy) return
    const step = ++serial
    if (kind === 'logout' && (!(await confirmLogout()) || step !== serial)) return
    const code = state.code.trim()
    if (kind === 'redeem' && !/^[a-zA-Z0-9-]{1,50}$/.test(code))
      return paint({ notice: '请填写有效兑换码' })
    paint({ busy: true, notice: '' })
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
        await api.signin(sign.key('sign'))
        sign.clear()
        notice = '签到成功'
      }
      if (kind === 'redeem') {
        const result = await api.redeem(code, claim.key(code.toUpperCase()))
        claim.clear()
        notice = '兑换成功，积分 +' + result.delta
      }
      if (step === serial) await read(notice)
    } catch (error) {
      if (step !== serial) return
      if (!api.active()) paint(initial)
      paint({ busy: false, notice: kind === 'logout' ? '已退出本机，服务端注销未确认' : message(error) })
    }
  }
  async function save(value: string) {
    if (state.busy || !state.editing) return
    const nickname = value.trim()
    if (!nickname) return paint({ notice: '请填写昵称' })
    const step = ++serial
    paint({ busy: true, notice: '' })
    try {
      const avatar = state.avatarPath ? await readAvatar(state.avatarPath) : undefined
      // 离开页面或切换账号后，不能提交上一个人的临时头像。
      if (step !== serial) return
      await api.saveProfile(nickname, avatar)
      if (step === serial) await read('资料已保存')
    } catch (error) {
      if (step !== serial) return
      if (!api.active()) paint(initial)
      paint({ busy: false, notice: message(error) })
    }
  }
  return {
    read,
    save,
    edit() {
      paint({ editing: true, notice: '' })
    },
    chooseAvatar(avatarPath: string) {
      paint({ avatarPath, notice: '' })
    },
    act,
    hide() {
      ++serial
      paint(initial)
    },
    open() {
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
