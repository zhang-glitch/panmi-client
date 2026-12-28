import type { Code } from '@/api/admin/codes'
// 与服务端的随机码格式一致，使用 16 个随机字节，去掉填充和契约不接受的字符。
export function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return btoa(String.fromCharCode(...bytes))
    .slice(0, 22)
    .replace(/[+/]/g, '-')
    .toUpperCase()
}

// 截止日含当天。北京时间次日零时等于所选日期的 UTC 16 时，不受设备时区影响。
export const expiry = (date: string) => date + 'T16:00:00.000Z'
export function status(code: Code) {
  if (code.disabled) return '已停用'
  if (Date.parse(code.expiresAt) <= Date.now()) return '已过期'
  if (code.maxUses > 0 && code.used >= code.maxUses) return '已用尽'
  return '可领取'
}
