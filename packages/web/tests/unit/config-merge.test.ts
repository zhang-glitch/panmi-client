import { expect, test } from 'vitest'
import { reconcile } from '@/modules/admin/config/merge'
import type { ConfigData } from '@/api/admin/config'
import { siteConfig } from '../fixtures/site'
import { defaultAuthor } from '@/views/author/profile'
import { pick } from '@/modules/admin/config/fields'

const meta = { updatedAt: '', updatedBy: 'admin' }

test('并发编辑作者资料时，冲突提示显示各自的链接，保留远程站点设置', () => {
  const mine = { ...pick('site', siteConfig), author: defaultAuthor }
  const links = { ...defaultAuthor.links, 掘金: 'https://example.test/posts' }
  const latest = { ...siteConfig, siteName: '新版', author: { ...defaultAuthor, links } }
  const { rows, merged } = reconcile('site', siteConfig, mine, latest, { author: 'latest' })
  expect(rows).toHaveLength(1)
  expect(rows[0].latest).toContain(links.掘金)
  expect(merged).toMatchObject({ siteName: '新版', author: latest.author })
})

test('全部恢复默认后发生冲突，隐藏规则也能恢复，保留其他人新加的规则', () => {
  const hidden = 'POST /api/dev/login'
  const removed = 'POST /api/dev/mini/login'
  const extra = 'POST /api/auth/status'
  const limit = { guest: 12, user: 20 }
  const base: ConfigData = {
    ...meta,
    key: 'rate_limit_config',
    total: { id: 'global', name: '累计', guest: 240, user: 480 },
    routes: [],
    overrides: { [hidden]: limit, [removed]: limit },
    dynamicKeyFailuresPerIp: 8,
  }
  const latest = { ...base, overrides: { [hidden]: limit, [extra]: limit }, dynamicKeyFailuresPerIp: 6 }
  const reset = { overrides: {}, dynamicKeyFailuresPerIp: 8 }
  expect(reconcile('limits', base, reset, latest)).toEqual({
    rows: [],
    merged: { overrides: { [extra]: limit }, dynamicKeyFailuresPerIp: 6 },
  })
  const revised = { ...latest, overrides: { [hidden]: { ...limit, user: 40 } } }
  const result = reconcile('limits', base, reset, revised)
  expect(result.rows).toMatchObject([{ mine: '恢复默认', latest: expect.stringContaining('40 次/分') }])
  expect(result.merged).toEqual({ overrides: {}, dynamicKeyFailuresPerIp: 6 })
  expect(reconcile('limits', base, reset, revised, { [result.rows[0].id]: 'latest' }).merged).toEqual({
    overrides: revised.overrides,
    dynamicKeyFailuresPerIp: 6,
  })
  expect(reconcile('limits', base, { ...reset, overrides: base.overrides }, revised).rows).toEqual([])
})

test('发布新默认值后只合并本页实际改过的限流字段', () => {
  const config = (guest: number): ConfigData => ({
    ...meta,
    key: 'rate_limit_config',
    overrides: {},
    total: { id: 'global', name: '累计', guest: 240, user: 480 },
    routes: [{ id: 's', name: '搜索', guest, user: 30 }],
  })
  const draft = { overrides: { s: { guest: 15, user: 40 } } }
  const result = reconcile('limits', config(15), draft, config(20))
  expect(result.rows).toEqual([])
  expect(result.merged).toMatchObject({ overrides: { s: { guest: 20, user: 40 } } })
})

test('编辑时服务端新增限流接口，保留新接口的自定义频率', () => {
  const base: ConfigData = {
    ...meta,
    key: 'rate_limit_config',
    total: { id: 'global', name: '累计', guest: 240, user: 480 },
    routes: [],
    overrides: {},
  }
  const latest = {
    ...base,
    routes: [{ id: 's', name: '搜索', guest: 15, user: 30 }],
    overrides: { s: { guest: 10, user: 40 } },
  }
  const result = reconcile('limits', base, { overrides: {} }, latest)
  expect(result.rows).toEqual([])
  expect(result.merged).toMatchObject({ overrides: latest.overrides })
})

test('同一插件独立参数自动合并，删除与修改同一参数才需选择', () => {
  const source = (options?: Record<string, string>): ConfigData => ({
    ...meta,
    key: 'search_config',
    plugins: [{ id: 'cyg', name: '查询', enabled: true, options }],
  })
  const result = reconcile('sources', source(), source({ page: '2' }), source({ per_page: '30' }))
  expect(result.rows).toEqual([])
  expect(result.merged).toMatchObject({ plugins: [{ options: { page: '2', per_page: '30' } }] })
  const cleared = reconcile('sources', source({ page: '1' }), source({}), source({ page: '3' }))
  expect(cleared.rows).toMatchObject([{ label: '搜索插件 · 查询 · 页码', latest: '3', mine: '未填写' }])
  expect(cleared.merged).toMatchObject({ plugins: [{ options: {} }] })
  const removed = reconcile('sources', source({ region: 'a' }), source(), source({ region: 'b' }))
  expect(removed.rows).toMatchObject([
    { label: '搜索插件 · 查询 · region', latest: 'b', mine: '未填写' },
  ])
  expect(removed.merged).not.toHaveProperty('plugins.0.options')
})

test('独立恢复默认时只移除相应覆盖值，不丢失并发改动', () => {
  const base: ConfigData = {
    ...meta,
    key: 'rate_limit_config',
    total: { id: 'global', name: '累计', guest: 240, user: 480 },
    routes: [{ id: 's', name: '搜索', guest: 15, user: 30 }],
    overrides: { global: { guest: 120, user: 480 }, s: { guest: 10, user: 30 } },
  }
  const latest = { ...base, overrides: { ...base.overrides, s: { guest: 10, user: 42 } } }
  const result = reconcile('limits', base, { overrides: {} }, latest)
  expect(result.rows).toEqual([])
  expect(result.merged).toEqual({ overrides: { s: { guest: 15, user: 42 } } })
  expect(latest.overrides).toHaveProperty('global')
  // 对方已恢复默认时，也应保留本地对同一行用户频率的独立修改。
  const reset = reconcile(
    'limits',
    base,
    { overrides: { ...base.overrides, s: { guest: 10, user: 40 } } },
    { ...base, overrides: {} },
  )
  expect(reset.rows).toEqual([])
  expect(reset.merged).toEqual({ overrides: { s: { guest: 15, user: 40 } } })
})
test('搜索配置按字段合并，同一字段改成相同值无需重复确认', () => {
  const search = { firstSeconds:2,backgroundSeconds:15,cacheMinutes:30 }
  const base: ConfigData = { ...meta, key:'search_config', search }
  const result = reconcile('search',base,
    {search:{...search,firstSeconds:4,backgroundSeconds:0}},
    {...base,search:{...search,backgroundSeconds:0,cacheMinutes:0}})
  expect(result.rows).toEqual([])
  expect(result.merged).toMatchObject({search:{firstSeconds:4,backgroundSeconds:0,cacheMinutes:0}})
})
test('可选介绍冲突，分类名称和状态分别合并，并保留另一边新增的标签', () => {
  const cat = { code: 'life', label: '生活', order: 1, enabled: true }
  const base: ConfigData = { ...meta, key: 'tool_config', categories: [cat] }
  const latest = {
    ...base,
    categories: [{ ...cat, enabled: false }],
    libraryIntro: '最新',
    suggestedTags: ['标签'],
  }
  const result = reconcile(
    'tools',
    base,
    { categories: [{ ...cat, label: '日常' }], libraryIntro: '我的' },
    latest,
    { categories: 'latest' },
  )
  expect(result.rows.find((row) => row.id === 'libraryIntro')?.original).toBe('未填写')
  expect(result.rows).toHaveLength(1)
  expect(result.merged).toEqual({
    categories: [{ ...cat, label: '日常', enabled: false }],
    suggestedTags: ['标签'],
    libraryIntro: '我的',
  })
})
test('来源参数修改在对比中可见', () => {
  const item = { id: 'source', name: '频道', enabled: true }
  const base: ConfigData = { ...meta, key: 'search_config', channels: [item] }
  const result = reconcile(
    'sources',
    base,
    { channels: [] },
    { ...base, channels: [{ ...item, options: { group: '新分组' } }] },
  )
  expect(result.rows[0].latest).toContain('group = 新分组')
})

const cats = (names: string[]) =>
  names.map((code, i) => ({ code, label: code, enabled: true, order: i + 1 }))
const listBase: ConfigData = { ...meta, key: 'tool_config', categories: cats(['甲', '乙', '丙', '丁']) }
test('同标识新增按选定位置插入，独立新增项不会挤走该位置', () => {
  const draft = { categories: cats(['新', '甲', '乙', '丙', '丁']) }
  const latest = { ...listBase, categories: cats(['另', '新', '甲', '乙', '丙', '丁']) }
  const result = reconcile('tools', listBase, draft, latest)
  expect(result.rows[0].mine).toContain('位置 · 1')
  expect(result.merged).toEqual({ categories: cats(['新', '另', '甲', '乙', '丙', '丁']) })
  expect(reconcile('tools', listBase, draft, latest, { [result.rows[0].id]: 'latest' }).merged).toEqual({
    categories: latest.categories,
  })
  const mine = { categories: cats(['新', '二', '甲', '乙', '丙', '丁']) }
  const remote = { ...listBase, categories: cats(['二', '新', '甲', '乙', '丙', '丁']) }
  expect(reconcile('tools', listBase, mine, remote).merged).toEqual(mine)
})

test('同名频道大小写差异只保留已发布拼写，开关冲突仍可选择', () => {
  const base: ConfigData = { ...meta, key: 'search_config', channels: [] }
  const channel = { id: 'news', name: 'news', enabled: false }
  const latest = { ...base, channels: [channel] }
  const mine = { id: 'News', name: 'News', enabled: false }
  expect(reconcile('sources', base, { channels: [mine] }, latest)).toEqual({
    rows: [],
    merged: { channels: [channel] },
  })
  const conflict = reconcile('sources', base, { channels: [{ ...mine, enabled: true }] }, latest)
  expect(conflict.rows).toHaveLength(1)
  expect(conflict.merged).toEqual({ channels: [{ ...channel, enabled: true }] })
  expect(mine.id).toBe('News')
})
test('同标识新增采用所选版本的位置，同名分类显示编码', () => {
  const mine = cats(['新', '甲', '乙', '丙', '丁'])
  const latest = cats(['甲', '乙', '丙', '丁', '新'])
  const moved = reconcile('tools', listBase, { categories: mine }, { ...listBase, categories: latest })
  expect(moved.rows[0].mine).toContain('位置 · 1')
  expect(moved.rows[0].latest).toContain('位置 · 5')
  latest[4].label = '甲'
  const result = reconcile('tools', listBase, { categories: mine }, { ...listBase, categories: latest })
  expect(result.rows[0].label).toContain('甲（新）')
  expect(result.merged).toEqual({ categories: mine })
  const applied = reconcile(
    'tools',
    listBase,
    { categories: mine },
    { ...listBase, categories: latest },
    { [result.rows[0].id]: 'latest' },
  )
  expect(applied.merged).toEqual({ categories: latest })
})
test('排序只比较三方共有项，双方新增保留位置，状态与名称独立合并', () => {
  const categories = cats(['乙', '本地', '甲', '丙', '丁'])
  categories[0].label = '新乙'
  const latest = cats(['甲', '乙', '丙', '远端', '丁'])
  latest[1].enabled = false
  const result = reconcile('tools', listBase, { categories }, { ...listBase, categories: latest })
  const expected = cats(['乙', '本地', '甲', '丙', '远端', '丁'])
  expected[0].label = '新乙'
  expected[0].enabled = false
  expect(result).toEqual({ rows: [], merged: { categories: expected } })
})
test('删除对修改、同标识新增和不同排序分别选择，不回滚别的修改', () => {
  const draft = { categories: cats(['丙', '甲', '乙', '新增']) }
  const latest = { ...listBase, categories: cats(['乙', '甲', '丙', '丁', '新增']) }
  latest.categories[3].enabled = false
  latest.categories[4].label = '新项'
  draft.categories[1].label = '我的甲'
  const result = reconcile('tools', listBase, draft, latest)
  expect(result.rows.map((r) => r.kind)).toEqual(['删除', '新增', '排序'])
  expect(result.rows[0]).toMatchObject({ mine: '删除此项', latest: expect.stringContaining('停用') })
  expect(result.rows[1].original).toBe('尚未添加')
  expect(result.rows[2].mine).toContain('1 · 丙')
  expect(result.rows[2].mine).toContain('2 · 甲')
  expect(result.rows[2].original).toContain('2 · 乙')
  const choices = Object.fromEntries(result.rows.map((row) => [row.id, 'latest' as const]))
  const applied = reconcile('tools', listBase, draft, latest, choices)
  const expected = structuredClone(latest.categories)
  expected[1].label = '我的甲'
  expect(applied.merged).toEqual({ categories: expected })
  expect(latest.categories[1].label).toBe('甲')
})
test('属性顺序不影响判定，同一属性分歧仅显示这一个字段', () => {
  const original = listBase.categories!
  const mine = original.map(({ code, order, enabled, label }) => ({ enabled, label, code, order }))
  mine[1].label = '新名称'
  const latest = structuredClone(original)
  latest[1].label = '新名称'
  expect(
    reconcile('tools', listBase, { categories: mine }, { ...listBase, categories: latest }).rows,
  ).toEqual([])
  latest[1].label = '另一名称'
  expect(
    reconcile('tools', listBase, { categories: mine }, { ...listBase, categories: latest }).rows,
  ).toMatchObject([
    { kind: '修改', label: '工具分类 · 乙 · 名称', original: '乙', mine: '新名称', latest: '另一名称' },
  ])
})
test('关键词增删去重，插件参数变更、删除和新增互不覆盖', () => {
  const original = { ...listBase, suggestedTags: ['原', '移除'] }
  const merged = reconcile(
    'tools',
    original,
    { suggestedTags: ['原', '新'] },
    { ...original, suggestedTags: ['原', '远端', '移除'] },
  )
  expect(merged.merged).toMatchObject({ suggestedTags: ['原', '远端', '新'] })
  const item = { id: 'x', name: '插件', enabled: true, options: { page: '1' } }
  const base: ConfigData = { ...meta, key: 'search_config', plugins: [item] }
  const local = { id: 'x', name: '插件', enabled: true }
  const added = { ...local, id: 'y' }
  const result = reconcile(
    'sources',
    base,
    { plugins: [local, added] },
    { ...base, plugins: [{ ...item, enabled: false }] },
  )
  expect(result.merged).toEqual({ plugins: [{ ...local, enabled: false }, added] })
  expect(
    reconcile('sources', base, { plugins: [{ ...item, options: {} }] }, { ...base, plugins: [] }).rows[0]
      .mine,
  ).toContain('默认')
})

test('关键词排序只对比移动的位置，删除一侧的关键词不会再次出现', () => {
  const original = { ...listBase, suggestedTags: ['甲', '乙', '丙', '丁'] }
  const { rows, merged } = reconcile(
    'tools',
    original,
    { suggestedTags: ['乙', '甲', '丙', '丁'] },
    { ...original, suggestedTags: ['甲', '丙', '乙', '丁'] },
  )
  expect(rows[0].latest).not.toContain('丁')
  expect(merged).toMatchObject({ suggestedTags: ['乙', '甲', '丙', '丁'] })
})
test('渠道和插件沿用无序号结构，双方独立新增，保留原有启用状态', () => {
  const base: ConfigData = { ...meta, key: 'search_config', channels: [] }
  const a = { id: 'a', name: '甲频道', enabled: true }
  const b = { id: 'b', name: '乙频道', enabled: false }
  expect(reconcile('sources', base, { channels: [b] }, { ...base, channels: [a] }).merged).toEqual({
    channels: [a, b],
  })
})

test('清空推荐标签与另一位管理员新增标签冲突，允许采用远端列表', () => {
  const before = { ...listBase, suggestedTags: ['原'] }
  const current = { ...before, suggestedTags: ['原', '新增'] }
  const draft = { suggestedTags: [] }
  const { rows } = reconcile('tools', before, draft, current)
  expect(rows[0]).toMatchObject({ mine: '空列表', latest: '原、新增', kind: '删除' })
  const result = reconcile('tools', before, draft, current, { [rows[0].id]: 'latest' })
  expect(result.merged).toMatchObject({ suggestedTags: current.suggestedTags })
})
