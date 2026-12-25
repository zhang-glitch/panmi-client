import type { SiteFields } from '@/api/admin/site'
import { feedbackHref } from '@/modules/site/feedback'
export function siteIssues(value: SiteFields) {
  return {
    siteName: !value.siteName?.trim() ? '请填写站点名称' : '',
    disclaimer: !value.disclaimer?.trim() ? '请填写免责声明' : '',
    hotKeywords:
      value.hotKeywords.length > 20 || value.hotKeywords.some((word) => word.length > 50)
        ? '种子热词最多 20 个，每个最多 50 字'
        : '',
    feedbackTarget:
      value.feedbackTarget && !feedbackHref(value.feedbackTarget)
        ? '反馈目标应为邮箱或不含登录信息的 HTTPS 地址'
        : '',
    qrCodes: value.qrCodes.length > 20 ? '二维码入口最多 20 个，请移除多余的入口' : '',
  }
}
export function siteProblem(value: SiteFields) {
  return Object.values(siteIssues(value)).find(Boolean) || ''
}
