import type { Config, PublicQrEntry, Page } from '@panmi/shared'
import { request } from '../http'

export type QrEntry = Omit<PublicQrEntry, 'imageUrl'> & { imageKey: string; enabled: boolean }
export type SiteFields = Omit<Config['site'], 'qrCodes'> & { qrCodes: QrEntry[] }
export interface NoticeInput {
  title: string
  body: string
  published: boolean
}
export interface AdminNotice extends NoticeInput {
  id: string
  revision: number
  publishedAt?: string
}
interface Asset {
  imageKey: string
  previewUrl: string
  width: number
  height: number
  bytes: number
}

const root = '/admin/notices'
export function adminNotices(cursor: string, signal: AbortSignal) {
  return request<Page<AdminNotice>>(root + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''), {
    signal,
  })
}
export function publish(input: NoticeInput, key: string, signal: AbortSignal) {
  return request<AdminNotice>(root, {
    method: 'POST',
    body: input,
    headers: { 'Idempotency-Key': key },
    signal,
  })
}
export function updateNotice({ id, revision }: AdminNotice, input: NoticeInput, signal: AbortSignal) {
  return request<AdminNotice>(root + '/' + encodeURIComponent(id), {
    method: 'PUT',
    body: { ...input, revision },
    signal,
  })
}
export function uploadQr(file: File, key: string, signal: AbortSignal) {
  const body = new FormData()
  body.append('file', file)
  return request<Asset>('/admin/qr-images', {
    method: 'POST',
    body,
    headers: { 'Idempotency-Key': key },
    signal,
  })
}
// 已保存配置只含素材键，预览请求仍由服务端核对当前管理员身份。
export const qrUrl = (key: string) =>
  (import.meta.env.VITE_API_BASE || '/api') + '/qr-images/' + encodeURIComponent(key)
