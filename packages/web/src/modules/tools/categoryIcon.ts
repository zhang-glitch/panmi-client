// 卡片、分类导航和分组标题使用相同图标。未知的自定义分类由调用方提供回退。
const icons: Record<string, string> = {
  dev: 'code',
  ai: 'spark',
  productivity: 'list',
  design: 'edit',
  media: 'play',
  education: 'file',
  storage: 'cloud',
  browser: 'site',
  data: 'trend',
  utility: 'search',
  collaboration: 'feedback',
  other: 'tools',
}
export function categoryIcon(code: string) {
  return Object.hasOwn(icons, code) ? icons[code] : undefined
}
