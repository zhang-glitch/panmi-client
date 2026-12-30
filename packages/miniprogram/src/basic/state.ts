import type { Config, Resource } from '@panmi/shared'
import { identity } from './api'
export type Render<T> = (data: T) => void
export type Input = { detail: { value: string } }
export type Tap = { currentTarget: { dataset: { value: string } } }

export function message(error: unknown) {
  return error instanceof Error ? error.message : '微信登录失败，请重试'
}
export function copy(data: string) {
  wx.setClipboardData({ data, fail: () => wx.showToast({ title: '复制失败，请重试', icon: 'none' }) })
}
// 只对本会话、同一输入的未决操作复用幂等键。完成后主动清空，避免多次兑换被误认为重试。
export function attempt() {
  let signature = '',
    key = ''
  return {
    key(input: string) {
      const next = identity() + ':' + input
      if (signature !== next) {
        signature = next
        key = 'mini-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
      }
      return key
    },
    clear() {
      signature = ''
    },
  }
}
export function present(item: Resource, types: Config['panTypes']) {
  const bytes = item.sizeBytes
  const size = bytes
    ? bytes >= 1073741824
      ? (bytes / 1073741824).toFixed(1) + ' GB'
      : Math.max(1, Math.round(bytes / 1048576)) + ' MB'
    : ''
  const label = types.find((p) => p.code === item.type)?.label || item.type
  return {
    id: item.id,
    type: item.type,
    title: item.title,
    source: item.source,
    label,
    size,
    date: item.publishedAt?.slice(0, 10) || '',
    isUnlocked: item.isUnlocked,
  }
}
