import type { Code } from '@/api/admin/codes'
// 截止日含当天。北京时间次日零时等于所选日期的 UTC 16 时，不受设备时区影响。
export const expiry = (date: string) => date + 'T16:00:00.000Z'
export function status(code: Code) {
  if (code.disabled) return '已停用'
  if (Date.parse(code.expiresAt) <= Date.now()) return '已过期'
  if (code.used >= code.maxUses) return '已用尽'
  return '可领取'
}
