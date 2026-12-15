// 管理端校验和门户展示共用允许的目标，防止配置中带入凭据或邮件参数。
export function feedbackHref(value: string) {
  if (/^https:\/\/[^\s]+$/.test(value) && URL.canParse(value)) {
    const url = new URL(value)
    return url.username || url.password ? '' : value
  }
  return /^[^@\s:?#/]+@[^@\s:?#/]+\.[^@\s:?#/]+$/.test(value) ? 'mailto:' + value : ''
}
