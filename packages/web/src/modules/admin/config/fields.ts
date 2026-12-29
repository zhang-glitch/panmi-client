import type { Key, ConfigData, Section, Sections } from '@/api/admin/config'
export const keys: Record<Section, Key> = {
  limits: 'rate_limit_config',
  sources: 'search_config',
  search: 'search_config',
  tools: 'tool_config',
  rankings: 'tool_config',
  rules: 'points_config',
  site: 'site_config',
}
const fields: { [S in Section]: (keyof Sections[S])[] } = {
  limits: ['overrides', 'dynamicKeyFailuresPerIp'],
  sources: ['channels', 'plugins', 'panTypes'],
  search: ['search'],
  rules: ['rules'],
  tools: ['libraryIntro', 'categories', 'dailySubmitLimit', 'suggestedTags', 'urlBlacklist'],
  site: [
    'siteName',
    'slogan',
    'defaultTheme',
    'disclaimer',
    'firstVisitTip',
    'insufficientPointsText',
    'hotKeywords',
    'feedbackTarget',
    'author',
    'authorEntryEnabled',
    'qrCodes',
  ],
  rankings: ['githubBoards'],
}
export function pick<S extends Section>(section: S, data: ConfigData): Sections[S] {
  const part = Object.fromEntries(fields[section].map((k) => [k, data[k as keyof ConfigData]]))
  // 网盘、分类、榜单和二维码统一按持久化次序显示，草稿不与基线共享数组。
  const result = JSON.parse(JSON.stringify(part))
  // 二期字段不进入可编辑副本，版本冲突重做时仍沿用服务器的新值。
  if (section === 'rules') {
    const { signin, toolApproved, detailUnlockCost } = result.rules
    result.rules = { signin, toolApproved, detailUnlockCost }
  }
  if (section === 'rankings') result.githubBoards ??= []
  for (const key of ['panTypes', 'categories', 'githubBoards', 'qrCodes'])
    result[key]?.sort((a: { order: number }, b: { order: number }) => a.order - b.order)
  return result
}
// 白名单仅取可写字段，另一页始终来自已发布版本，保留积分规则内的二期参数。
export function payload(section: Section, base: ConfigData, draft: object) {
  const value: Record<string, unknown> = {}
  for (const page of Object.keys(keys) as Section[]) {
    if (keys[page] === keys[section]) for (const key of fields[page]) value[key] = base[key]
  }
  // 广告和关注奖励由后续版本管理。冲突后仅从最新快照继承，避免旧草稿覆盖。
  if (section === 'site') return { ...draft, features: base.features }
  if (section === 'rules') return { rules: { ...base.rules, ...(draft as Sections['rules']).rules } }
  return { ...value, ...draft }
}
export function words(text: string) {
  return [
    ...new Set(
      text
        .split(/[,，\n]/)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ]
}
