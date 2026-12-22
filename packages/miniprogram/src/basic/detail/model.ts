import * as api from '../api'
import { attempt, copy, message, present, type Render } from '../state'
import type { ResourceLink } from '@panmi/shared'
import { local } from '../../config'
export const initial = {
  loginLabel: local?.label ?? '微信登录',
  item: null as ReturnType<typeof present> | null,
  preview: null as ReturnType<typeof present> | null,
  link: null as ResourceLink | null,
  cost: 0,
  balance: 0,
  disclaimer: '',
  logged: false,
  verifying: false,
  busy: false,
  error: '',
  notice: '',
}

export function detailModel(id: string, render: Render<typeof initial>) {
  const charge = attempt()
  let serial = 0,
    state = { ...initial }
  function paint(changes: Partial<typeof initial>) {
    render((state = { ...state, ...changes }))
  }
  // 打开、前台恢复、登录及写入结果不明时一律从摘要复核。只有用户再次按确认才允许写入。
  async function read(notice = '') {
    const step = ++serial
    // 登录或解锁后在原卡片内等待复核，离开页面仍立即清除链接和余额。
    if (!state.busy) paint({ busy: true, verifying: true, error: '' })
    try {
      const [item, cfg, wallet] = await Promise.all([
        api.summary(id),
        api.config(),
        api.active() ? api.balance() : null,
      ])
      if (step !== serial) return
      api.remember(id, item.isUnlocked)
      const link = item.isUnlocked ? await api.detail(id) : null
      if (step !== serial) return
      if (link) charge.clear()
      paint({
        item: present(item, cfg.panTypes),
        preview: null,
        cost: item.cost,
        disclaimer: cfg.site.disclaimer,
        balance: wallet?.balance ?? 0,
        logged: !!wallet,
        link,
        verifying: false,
        busy: false,
        notice: link ? '' : notice,
      })
    } catch (error) {
      if (step === serial) paint({ ...initial, error: message(error) })
    }
  }
  return {
    read,
    hide() {
      ++serial
      // 暂离仅保留公开摘要，恢复时重新核对授权和价格，不复用链接与余额。
      const preview = state.item ? { ...state.item, isUnlocked: false } : state.preview
      paint({ ...initial, preview, verifying: true })
    },
    async login() {
      if (state.busy) return
      const step = ++serial
      paint({ busy: true, notice: '' })
      try {
        await api.signIn(() => step === serial)
        if (step === serial) await read()
      } catch (error) {
        if (step === serial) paint({ busy: false, notice: message(error) })
      }
    },
    async unlock() {
      if (state.busy || !state.logged || state.link || state.balance < state.cost) return
      const step = ++serial
      paint({ busy: true, notice: '' })
      let notice = ''
      try {
        await api.unlock(id, state.cost, charge.key(id + ':' + state.cost))
        charge.clear()
      } catch (error) {
        notice = message(error)
      }
      if (step === serial) await read(notice)
    },
    credits() {
      api.returnTo(id)
    },
    copy() {
      const { url, extractionCode } = state.link!
      copy(url + (extractionCode ? ' 提取码：' + extractionCode : ''))
    },
  }
}
