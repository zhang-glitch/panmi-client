import {
  ApiError,
  client,
  nextSigninReset,
  formatDriveShare,
  resolveShareLink,
  drivePasteHint,
  type MiniSession,
  type Resource,
  type ResourceLink,
  type ResourceSummary,
  type Config,
  type Page,
} from '@panmi/shared'
import { apiBase, local, preview } from '../config'
import { login } from '../api/scan'
export { ApiError, nextSigninReset, formatDriveShare, drivePasteHint, resolveShareLink }
export type Filter = { types: string[]; range: string; sort: string }
export type Balance = { balance: number; signedToday: boolean }
const sessionPath = '/auth/mini/session'
const unavailable = '当前为离线预览，尚未配置微信服务'
const expired = '登录已失效，请重新登录'

// 凭证永不进入页面数据或本地存储。换号时同时丢弃私人标记及返回意图。
let token = ''
let generation = 0
const grants = new Set<string>()
const sessionListeners = new Set<() => void>()
export function onSessionChange(listener: () => void) {
  sessionListeners.add(listener)
  return () => sessionListeners.delete(listener)
}
let resume = ''
function change(value: string) {
  token = value
  generation++
  resume = ''
  grants.clear()
  for (const listener of sessionListeners) listener()
}
export const active = () => !!token
export const identity = () => generation
export const granted = (id: string) => grants.has(id)
export function remember(id: string, owned: boolean) {
  if (owned) grants.add(id)
  else grants.delete(id)
}
let walletVersion = 0
export const walletRevision = () => walletVersion
export const pending = () => resume
export function returnTo(id: string) {
  resume = id
}

// 仅搜索页传入任务句柄。切词或离开页面时可中止原生请求，不影响其他页面和写操作。
export type SearchTask = { request?: ReturnType<typeof wx.request> }
const send = client<SearchTask>(async (path, opts) => {
  if (!apiBase) throw new Error(unavailable)
  const header = { ...opts.headers }
  const pair = preview?.pair || local?.pair
  if (pair) header['X-Panmi-Pair'] = pair
  if (token) header.Authorization = 'Bearer ' + token
  return new Promise<{ status: number; data: unknown }>((resolve, reject) => {
    const task = wx.request({
      url: apiBase + path,
      method: opts.method || 'GET',
      header,
      data: opts.body,
      // 首搜最长聚合 30 秒，额外预留传输时间。续页只读快照。
      timeout: opts.signal && !path.includes('&cursor=') ? 35000 : 15000,
      success: (res) => resolve({ status: res.statusCode, data: res.data }),
      fail: () => reject(new Error('网络连接失败，请重试')),
    })
    if (opts.signal) opts.signal.request = task
  })
})
async function request<T>(path: string, opts?: Parameters<typeof send>[1]) {
  const start = generation
  try {
    const value = await send<T>(path, opts)
    if (start !== generation) throw new Error(expired)
    return value
  } catch (error) {
    if (
      start === generation &&
      error instanceof ApiError &&
      (error.status === 401 || error.code === 'USER_BANNED')
    )
      change('')
    // 旧版局域网转发服务可能直接返回启动命令。只处理预览配对错误，保留业务拒绝原因。
    if ((preview || local) && error instanceof ApiError && error.code === 'FORBIDDEN' &&
        error.message.includes('dev:mini:')) {
      throw new ApiError(403, '预览连接已失效，请重新打开最新预览', 'PREVIEW_EXPIRED')
    }
    throw error
  }
}
export async function signIn(current: () => boolean) {
  if (!apiBase) throw new Error(unavailable)
  const start = generation
  // 模拟身份与微信登录共用会话边界。取消选择时保留当前账号。
  const accounts = local?.accounts
  const input = accounts
    ? await new Promise<string>((resolve) => {
        wx.showActionSheet({
          itemList: accounts.map(item => item.label),
          success: ({ tapIndex }) => resolve(accounts[tapIndex].account),
          fail: () => resolve(''),
        })
      })
    : await login()
  if (!input || !current() || start !== generation) return
  const value = await request<MiniSession>(local?.path ?? sessionPath, {
    method: 'POST', body: local ? { account: input } : { code: input },
  })
  if (current()) change(value.sessionToken)
}
export async function logout() {
  // 发送时取旧凭证，本地立即退出。弱网失败也不得恢复私有视图。
  const revoke = send(sessionPath, { method: 'DELETE' })
  change('')
  await revoke
}
export const me = () => request<MiniSession['user']>('/me')
export const verifySession = () => request('/me?avatar=0')
export const saveProfile = (nickname: string, avatarBase64?: string) =>
  request('/me/profile', { method: 'PUT', body: { nickname, avatarBase64 } })
export const config = () => request<Config>('/config/public')
export const hot = () => request<Page<string>>('/search/hot-keywords')
export interface SearchPage extends Page<Resource> {
  grouped?: boolean
  total?: number
  snapshot?: string
  typeCounts?: Record<string, number>
}
export function search(word: string, filter: Filter, cursor: string, signal: SearchTask, snapshot?: string) {
  const params = ['keyword=' + encodeURIComponent(word), 'range=' + filter.range, 'sort=' + filter.sort]
  filter.types.forEach((type) => params.push('type=' + encodeURIComponent(type)))
  if (cursor) params.push('cursor=' + encodeURIComponent(cursor))
  else {
    if (!filter.types.length) params.push('group=drive')
    if (snapshot) params.push('snapshot=' + encodeURIComponent(snapshot))
    else if (filter.types.length) params.push('supplement=auto')
  }
  return request<SearchPage>('/search?' + params.join('&'), { signal })
}
const path = (id: string) => '/resource/' + encodeURIComponent(id)
export const summary = (id: string) => request<ResourceSummary>(path(id))
export const detail = (id: string) => request<ResourceLink>(path(id) + '/detail')
export const balance = () => request<Balance>('/points/balance')
function write<T>(url: string, key: string, body?: unknown) {
  return request<T>(url, { method: 'POST', headers: { 'Idempotency-Key': key }, body })
}
export async function unlock(id: string, expectedCost: number, key: string) {
  // 详情可能在扣分响应返回前关闭，断线也需要重新核对余额。
  walletVersion++
  try {
    return await write<ResourceLink & { charged: number; balance: number }>(
      path(id) + '/unlock', key, { expectedCost },
    )
  } finally {
    walletVersion++
  }
}
export const signin = (key: string) => write<Balance>('/points/signin', key)
export const redeem = (code: string, key: string) =>
  write<{ delta: number; balance: number }>('/points/redeem', key, { code })

export const newDynamicKey = () =>
  request<{ code: string; ticket: string; expiresIn: number }>('/auth/mini/dynamic-key', { method: 'POST' })
export const checkDynamicKey = (ticket: string) =>
  request<{ active: boolean }>('/auth/mini/dynamic-key/status', { method: 'POST', body: { ticket } })
