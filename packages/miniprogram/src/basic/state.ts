import type { Config, Resource } from '@panmi/shared'
import { identity } from './api'
export type Render<T> = (data: T) => void
export type Input = { detail: { value: string } }
export type Tap = { currentTarget: { dataset: { value: string } } }

export function message(error: unknown) {
  return error instanceof Error ? error.message : '微信登录失败，请重试'
}
// 只显示当前按钮的成功反馈。离页、内容变化或再次复制时，废弃上一次的异步回调。
export function copyFeedback(show: (key: string) => void, manual?: (data: string) => void) {
  let revision = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  function reset() {
    ++revision
    clearTimeout(timer)
  }
  function copy(data: string, key = 'success') {
    reset()
    const current = revision
    show('')
    wx.setClipboardData({
      data,
      success() {
        if (current !== revision) return
        show(key)
        timer = setTimeout(() => show(''), 1500)
      },
      fail() {
        if (current !== revision) return
        if (manual) manual(data)
        else wx.showToast({ title: '复制失败，请重试', icon: 'none' })
      },
    })
  }
  return { copy, reset }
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
