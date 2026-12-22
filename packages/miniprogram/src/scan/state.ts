import type { ScanDecision } from '@panmi/shared'
export const messages = {
  invalid: ['请扫描登录码', '请使用微信扫描盘觅网页版的登录码'],
  pending: ['确认登录盘觅网页版', '请确认这是你本人发起的登录'],
  busy: ['网页登录', '正在处理你的选择，请稍候'],
  confirmed: ['已确认登录', '请返回电脑继续使用盘觅'],
  cancelled: ['已取消登录', '你可以关闭此页面'],
  expired: ['二维码已过期', '请在电脑上刷新二维码后重新扫描'],
  duplicate: ['二维码已使用', '如需再次登录，请在电脑上刷新二维码'],
  failed: ['暂时无法确认结果', '请先查看网页登录状态，尚未完成时可重试'],
  denied: ['当前账号无法登录', '请检查微信账号后重试'],
  unconfigured: ['扫码登录暂不可用', '请稍后重试'],
}
export type Phase = keyof typeof messages
export type Outcome = 'accepted' | 'expired' | 'duplicate' | 'failed' | 'denied'
export type Action = ScanDecision['action']
export function readScene(raw = '') {
  try {
    const scene = decodeURIComponent(raw)
    return /^[a-f0-9]{32}$/.test(scene) ? scene : ''
  } catch {
    return ''
  }
}
export function view(phase: Phase) {
  const [heading, hint] = messages[phase]
  return { heading, hint, actionable: phase === 'pending' || phase === 'failed', busy: phase === 'busy' }
}
