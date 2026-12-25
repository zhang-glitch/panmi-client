import * as api from '../api'
import { attempt, message, present, type Render } from '../state'
import type { ResourceLink } from '@panmi/shared'
import { local } from '../../config'
export const initial = {
  loginLabel: local?.label ?? '微信登录',
  item: null as ReturnType<typeof present> | null,
  preview: null as ReturnType<typeof present> | null,
  link: null as ResourceLink | null,
  webLink: false,
  hasShare: false,
  pasteHint: '',
  manual: '',
  copyStatus: '',
  cost: 0,
  balance: 0,
  disclaimer: '',
  logged: false,
  verifying: false,
  busy: false,
  error: '',
  notice: '',
}

export function detailModel(id: string, render: Render<Partial<typeof initial>>) {
  const charge = attempt()
  // 完整口令留在逻辑层，只有手动复制时才发给视图。
  let shareText = ''
  let unsubscribe: (() => void) | undefined
  let serial = 0,
    state = { ...initial }
  function paint(changes: Partial<typeof initial>) {
    const previous = state
    state = { ...state, ...changes }
    if ('link' in changes) {
      if (state.link && state.item) {
        state.link = api.resolveShareLink(state.item.type, state.link)
      }
      state.webLink = /^https?:\/\//i.test(state.link?.url ?? '')
      state.pasteHint =
        state.webLink && state.item ? api.drivePasteHint(state.item.type, state.item.label) : ''
      shareText =
        state.item && state.link
          ? api.formatDriveShare(state.item.type, state.item.title, state.link)
          : ''
      state.hasShare = !!state.link && shareText !== state.link.url
      state.manual = ''
      state.copyStatus = ''
    }
    if (changes.logged !== undefined) {
      unsubscribe?.()
      if (state.logged) {
        unsubscribe = api.onSessionChange(() => {
          ++serial
          paint({ ...initial, error: '登录状态已变化，请重试' })
        })
      }
    }
    const patch = Object.fromEntries(
      Object.entries(state).filter(([key, value]) => previous[key as keyof typeof initial] !== value),
    )
    if (Object.keys(patch).length) render(patch)
  }
  // 打开、前台恢复、登录及写入结果不明时一律从摘要复核。只有用户再次按确认才允许写入。
  async function read(notice = '') {
    const step = ++serial
    // 登录或解锁后在原卡片内等待复核，离开页面仍立即清除链接和余额。
    if (!state.busy) paint({ busy: true, verifying: true, error: '' })
    try {
      const [item, cfg] = await Promise.all([api.summary(id), api.config()])
      if (step !== serial) return
      const logged = api.active()
      api.remember(id, item.isUnlocked)
      const link = item.isUnlocked ? await api.detail(id) : null
      // 仅旧版摘要缺失余额且需要扣分时补查。复看和免费解锁不依赖积分接口。
      const balance =
        item.balance ?? (logged && !item.isUnlocked && item.cost > 0 ? (await api.balance()).balance : 0)
      if (step !== serial) return
      if (link) charge.clear()
      paint({
        item: present(item, cfg.panTypes),
        preview: null,
        cost: item.cost,
        disclaimer: cfg.site.disclaimer,
        balance,
        logged,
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
        const receipt = await api.unlock(id, state.cost, charge.key(id + ':' + state.cost))
        if (step !== serial) return
        charge.clear()
        // 解锁回执已含授权链接和本次余额。缺少链接或结果不明确时才重新核对。
        if (receipt?.url) {
          api.remember(id, true)
          const { url, extractionCode, balance } = receipt
          return paint({
            item: { ...state.item!, isUnlocked: true },
            link: extractionCode ? { url, extractionCode } : { url },
            balance,
            busy: false,
          })
        }
      } catch (error) {
        if (step !== serial) return
        if (error instanceof api.ApiError && error.code === 'IDEMPOTENCY_CONFLICT') charge.clear()
        notice = message(error)
      }
      await read(notice)
    },
    credits() {
      api.returnTo(id)
    },
    copy(kind: 'share' | 'plain' | 'code' = 'share') {
      if (!state.link || state.verifying) return
      const data =
        kind === 'plain' ? state.link.url : kind === 'code' ? state.link.extractionCode : shareText
      if (!data) return
      const step = ++serial
      if (state.manual || state.copyStatus) paint({ manual: '', copyStatus: '' })
      wx.setClipboardData({
        data,
        success() {
          if (step === serial) paint({ copyStatus: kind === 'share' ? 'success' : kind, manual: '' })
        },
        fail() {
          if (step === serial) paint({ manual: data, copyStatus: '' })
        },
      })
    },
  }
}
