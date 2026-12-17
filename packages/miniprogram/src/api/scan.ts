import type { ScanDecision } from '@panmi/shared'
import type { Outcome } from '../scan/state'
import { apiBase, preview } from '../config'

// 每次手动操作重新获取一次性凭证，不跨重试缓存，也不请求用户资料。
export function login() {
  return new Promise<string>((resolve, reject) =>
    wx.login({
      timeout: 8000,
      success: (res) => (res.code ? resolve(res.code) : reject()),
      fail: () => reject(),
    }),
  )
}
export function send(data: ScanDecision, finish: (result: Outcome) => void) {
  return wx.request({
    url: apiBase + '/auth/miniprogram',
    method: 'POST',
    data,
    header: preview ? { 'X-Panmi-Pair': preview.pair } : {},
    timeout: 12000,
    success: ({ statusCode, data }) => {
      const body = data as { code?: string; ok?: boolean } | null
      if (statusCode === 200 && body?.ok === true) return finish('accepted')
      switch (body?.code) {
        case 'SCENE_INVALID':
          return finish('expired')
        case 'STATE_CHANGED':
          return finish('duplicate')
        case 'USER_BANNED':
        case 'FORBIDDEN':
          return finish('denied')
        default:
          return finish('failed')
      }
    },
    fail: () => finish('failed'),
  })
}
