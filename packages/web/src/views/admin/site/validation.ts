import type { SiteFields } from '@/api/admin/site'
import { feedbackHref } from '@/modules/site/feedback'
export function siteProblem(value: SiteFields) {
  if (!value.siteName || !value.disclaimer) return '请填写站点名称和免责声明'
  if (value.feedbackTarget && !feedbackHref(value.feedbackTarget))
    return '反馈目标应为邮箱或不含登录信息的 HTTPS 地址'
  if (value.hotKeywords.length > 20 || value.hotKeywords.some((word) => word.length > 50))
    return '种子热词最多 20 个，每个最多 50 字'
  return ''
}
