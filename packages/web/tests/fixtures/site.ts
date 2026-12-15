import type { PublicQrEntry } from '@panmi/shared'
import type { QrEntry, AdminNotice, SiteFields } from '@/api/admin/site'
import type { ConfigData } from '@/api/admin/config'
export function qrRows(count: number): QrEntry[] {
  const names = ['盘觅公众号', '盘觅小程序', '盘觅社区']
  return Array.from({ length: count }, (_, i) => ({
    id: 'q' + i,
    name: names[i] ?? '入口 ' + (i + 1),
    shortName: ['公众号', '小程序', '社区'][i] ?? String(i + 1),
    description: '演示二维码 · 仅供预览',
    imageKey: 'code' + i + '.png',
    order: i + 1,
    enabled: true,
    type: i === 0 ? 'official_account' : i === 1 ? 'mini_program' : 'other',
  }))
}
export function publicCodes(rows: QrEntry[]): PublicQrEntry[] {
  return rows
    .filter((row) => row.enabled)
    .map(({ id, type, name, shortName, description, order, imageKey }) => ({
      id,
      type,
      name,
      shortName,
      description,
      order,
      imageUrl: '/api/qr-images/' + imageKey,
    }))
}
export const siteConfig: ConfigData & SiteFields = {
  key: 'site_config',
  siteName: '盘觅',
  slogan: '搜索云端，发现好资料',
  firstVisitTip: '可免费搜索，查看链接需要登录并消耗积分',
  defaultTheme: 'system',
  disclaimer: '信息来自公开渠道，本站不存储文件，不保证链接有效性',
  insufficientPointsText: '积分不足，可签到、使用兑换码或提交工具赚取',
  feedbackTarget: '',
  hotKeywords: ['摄影教程', '设计素材', '英语听力'],
  qrCodes: qrRows(3),
  features: { adReward: false, followReward: false },
  updatedBy: 'admin',
  updatedAt: '2026-12-16T00:00:00Z',
}
export const notice: AdminNotice = {
  id: 'intro',
  title: '欢迎使用盘觅',
  body: '已解锁的资源可在个人中心再次查看。',
  published: true,
  revision: 2,
  publishedAt: '2026-12-14T10:00:00Z',
}
