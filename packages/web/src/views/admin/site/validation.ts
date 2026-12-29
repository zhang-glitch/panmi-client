import type { SiteFields } from '@/api/admin/site'
import { feedbackHref } from '@/modules/site/feedback'
export function authorIssue(field: string, text: string) {
  if (['name', 'tagline', 'bio'].includes(field)) return text.trim() ? '' : '请填写公开资料'
  if (field === 'wechat') return /\s/.test(text) ? '微信号不能包含空格' : ''
  return text && !feedbackHref(text).startsWith('https://') ? '请填写不含登录信息的 HTTPS 地址' : ''
}
function authorProblem(author: SiteFields['author']) {
  if (!author) return ''
  const { links, ...info } = author
  for (const [key, text] of Object.entries({ ...info, ...links })) {
    const error = authorIssue(key, text)
    if (error) return error
  }
  return ''
}
export function siteIssues(value: SiteFields) {
  return {
    author: authorProblem(value.author),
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
