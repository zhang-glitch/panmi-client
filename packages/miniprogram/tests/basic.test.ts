import { beforeEach, expect, it, vi } from 'vitest'
import type { Input, Tap } from '../src/basic/state'
import type { Resource } from '@panmi/shared'
import type { initial as Search } from '../src/basic/search/model'
import type { initial as Detail } from '../src/basic/detail/model'
import type { initial as Account } from '../src/basic/account/model'

type Request = Parameters<typeof wx.request>[0]
const base = 'https://example.test/api'
const routes = {
  search: () => import('../src/basic/search/index'),
  dynamic: () => import('../src/basic/dynamic/index'),
  account: () => import('../src/basic/account/index'),
  detail: () => import('../src/basic/detail/index'),
  about: () => import('../src/basic/about/index'),
}
type States = {
  search: typeof Search
  dynamic: typeof import('../src/basic/dynamic/model').initial
  account: typeof Account
  detail: typeof Detail
  about: typeof import('../src/basic/about/model').initial
}
type Instance<K extends keyof States> = {
  data: States[K]
  onLoad(options?: { id: string }): Promise<void>
  edit(): void
  chooseAvatar(e: { detail: { avatarUrl: string } }): void
  save(e: { detail: { value: { nickname: string } } }): Promise<void>
  input(e: Input): void
  detail(e: Tap): void
  hot(e: Tap): Promise<void>
  selectDrive(e: Tap): Promise<void> | undefined
  openChoice(e: Tap): void
  pick(e: Tap): Promise<void> | undefined
  choose(e: Tap & { currentTarget: { dataset: { key: string } } }): void
} & Record<
  | 'dynamicKey'
  | 'copyKey'
  | 'scan'
  | 'onShow'
  | 'onHide'
  | 'onUnload'
  | 'onReachBottom'
  | 'submit'
  | 'clear'
  | 'retry'
  | 'apply'
  | 'reset'
  | 'close'
  | 'open'
  | 'sign'
  | 'redeem'
  | 'about'
  | 'login'
  | 'logout'
  | 'copy'
  | 'copyUrl'
  | 'copyCode'
  | 'resume'
  | 'credits'
  | 'unlock',
  () => Promise<void>
>
const registry = vi.fn()
const patches = vi.fn()
async function mount<K extends keyof States>(name: K) {
  await routes[name]()
  const page = registry.mock.lastCall![0]
  const instance = Object.assign({}, page, {
    data: structuredClone(page.data),
    setData(this: { data: object }, value: object, done?: () => void) {
      patches(value)
      for (const [key, field] of Object.entries(structuredClone(value))) {
        const row = /^rows\[(\d+)\]$/.exec(key)
        const counter = /^(tabs|groups)\[(\d+)\]\.count$/.exec(key)
        if (counter) {
          const list = (this.data as typeof Search)[counter[1] as 'tabs' | 'groups']
          list[Number(counter[2])].count = field as number
        } else if (row) (this.data as typeof Search).rows[Number(row[1])] = field
        else Object.assign(this.data, { [key]: field })
      }
      done?.()
    },
  }) as Instance<K>
  await instance.onLoad({ id: '25' })
  return instance
}
const input = (value: string) => ({ detail: { value } })
const tap = (value: string, key = '') => ({ currentTarget: { dataset: { value, key } } })
const cfg = () => ({
  site: {
    authorEntryEnabled: false,
    siteName: '盘觅',
    slogan: '搜索',
    hotKeywords: ['默认推荐'],
    feedbackTarget: '',
    disclaimer: '说明',
  },
  panTypes: [
    { label: '云盘', code: 'a', enabled: true },
    { label: '其他', code: 'hidden', enabled: false },
  ],
  points: { signin: 1 } as { signin: number } | undefined,
})
const row = (id: number): Resource => ({
  id: String(id),
  title: '星空' + id,
  source: '样本',
  type: id === 1 ? 'unknown' : 'a',
  sizeBytes: id === 2 ? undefined : id === 1 ? 2147483648 : 1048576,
  publishedAt: id === 2 ? undefined : '2026-01-01',
  isUnlocked: false,
})
const readFile = vi.fn<ReturnType<typeof wx.getFileSystemManager>['readFile']>()
const host = {
  createIntersectionObserver: vi.fn(() => ({
    relativeToViewport: vi.fn().mockReturnThis(),
    observe: vi.fn<PageObserver['observe']>(),
    disconnect: vi.fn(),
  })),
  onNetworkStatusChange: vi.fn<typeof wx.onNetworkStatusChange>(),
  offNetworkStatusChange: vi.fn<typeof wx.offNetworkStatusChange>(),
  onAppHide: vi.fn<typeof wx.onAppHide>(),
  offAppHide: vi.fn<typeof wx.offAppHide>(),
  showModal: vi.fn<typeof wx.showModal>(),
  compressImage: vi.fn<typeof wx.compressImage>(),
  getFileSystemManager: () => ({ readFile }),
  showActionSheet: vi.fn<typeof wx.showActionSheet>(),
  login: vi.fn<typeof wx.login>(),
  request: vi.fn<typeof wx.request>(),
  scanCode: vi.fn<typeof wx.scanCode>(),
  navigateTo: vi.fn(),
  switchTab: vi.fn(),
  pageScrollTo: vi.fn(),
  setClipboardData: vi.fn<typeof wx.setClipboardData>(),
  showToast: vi.fn(),
}
const calls = (part: string) =>
  host.request.mock.calls.map(([o]) => o).filter((o) => o.url.includes(part))
let config = cfg(),
  balance = 0,
  signed = false,
  cost = 1,
  owned = false
let pin: string | undefined
const ok = (op: Request, data: unknown) =>
  op.success({
    statusCode: 200,
    data: op.url.includes('/search?') ? { remainingMs: 300000, ...(data as object) } : data,
  })
const fail = (op: Request, code = 'INVALID_INPUT', statusCode = 400) =>
  op.success({ statusCode, data: { code, message: code } })
let intercept: (op: Request) => boolean
beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  vi.doMock('../src/config', () => ({ apiBase: base, local: null, preview: null }))
  vi.stubGlobal('Page', registry)
  vi.stubGlobal('wx', host)
  config = cfg()
  balance = 0
  signed = false
  cost = 1
  owned = false
  pin = 'AB12'
  intercept = () => false
  host.showModal.mockImplementation((o) => o.success({ confirm: true }))
  host.compressImage.mockImplementation((o) => o.success({ tempFilePath: 'small.jpg' }))
  readFile.mockImplementation((o) => o.success({ data: 'AAAA' }))
  host.login.mockImplementation((o) => o.success({ code: 'once' }))
  host.request.mockImplementation((op) => {
    const path = op.url.slice(base.length)
    const done = (data: unknown) => ok(op, data)
    if (!intercept(op)) {
      if (path === '/config/public') done(config)
      else if (path === '/search/hot-keywords') done({ items: ['星空'] })
      else if (path.startsWith('/search?')) {
        const page = path.includes('cursor=') ? 20 : 0
        done({
          items: Array.from({ length: 20 }, (_, i) => ({
            ...row(i + 1 + page),
            isUnlocked: owned && i + 1 + page === 25 && !!op.header?.Authorization,
          })),
          nextCursor: page ? '' : 'c+/=',
          partial: !!page,
        })
      } else if (path === '/auth/mini/session') done({ sessionToken: 'secret' })
      else if (path === '/me' || path === '/me?avatar=0') done({ nickname: '读者', role: 'user' })
      else if (path === '/points/balance') done({ balance, signedToday: signed })
      else if (path === '/points/signin') {
        signed = true
        balance++
        done({})
      } else if (path === '/points/redeem') {
        balance += 2
        done({ delta: 2 })
      } else if (path === '/resource/25') {
        done({
          ...row(25),
          cost,
          isUnlocked: owned,
          balance: op.header?.Authorization ? balance : undefined,
        })
      } else if (path.endsWith('/detail')) done({ url: 'https://share.test', extractionCode: pin })
      else if (path.endsWith('/unlock')) {
        owned = true
        balance -= cost
        done({ url: 'https://share.test', extractionCode: pin, charged: cost, balance })
      } else throw Error('意外操作 ' + path)
    }
    return { abort: vi.fn() }
  })
})
it('微信登录从获取凭证到读取资料只更新按钮，不切换到整页加载', async () => {
  const me = await mount('account')
  await me.onShow()
  patches.mockClear()
  const pending = me.login()
  expect(me.data).toMatchObject({ ready: true, busy: true, logged: false })
  await me.login()
  await pending
  expect(host.login).toHaveBeenCalledTimes(1)
  expect(patches.mock.calls.some(([patch]) => patch.ready === false)).toBe(false)
  expect(me.data).toMatchObject({ ready: true, busy: false, logged: true })
})

it('真机预览使用独立配对，扫码只进入本小程序的确认页', async () => {
  vi.doMock('../src/config', () => ({ apiBase: base, local: null, preview: { pair: 'preview' } }))
  const page = await mount('account')
  await page.login()
  expect(calls('/auth/mini/session')[0].header).toEqual({ 'X-Panmi-Pair': 'preview' })
  await page.scan()
  const scan = host.scanCode.mock.calls[0][0]
  expect(scan.onlyFromCamera).toBe(true)
  scan.success({})
  page.scan()
  host.scanCode.mock.lastCall![0].success({ path: 'https://example.test' })
  expect(host.navigateTo).not.toHaveBeenCalled()
  const path = 'pages/scan/index?scene=' + 'f'.repeat(32)
  page.scan()
  host.scanCode.mock.lastCall![0].success({ path })
  expect(host.navigateTo).toHaveBeenCalledWith({ url: '/' + path, fail: expect.any(Function) })
})

it('本地身份选择支持取消、独立凭证、局域网配对和换人清理', async () => {
  const local = {
    path: '/dev/mini/login',
    pair: 'pair',
    label: '模拟登录',
    switchLabel: '切换测试身份',
    accounts: [
      { account: 'user2', label: '读者' },
      { account: 'admin', label: '管理员' },
    ],
  }
  vi.doMock('../src/config', () => ({ apiBase: base, local, preview: null }))
  const page = await mount('account')
  const api = await import('../src/basic/api')
  host.showActionSheet.mockImplementationOnce((o) => o.fail())
  await page.login()
  expect(api.active()).toBe(false)
  expect(host.request).not.toHaveBeenCalled()
  let count = 0
  host.showActionSheet.mockImplementation((o) => o.success({ tapIndex: count }))
  intercept = (op) => {
    if (!op.url.endsWith(local.path)) return false
    ok(op, { sessionToken: 'token' + ++count })
    return true
  }
  await page.login()
  expect(page.data.switchLabel).toBe('切换测试身份')
  expect(calls('/dev/mini/login')[0].data).toEqual({ account: 'user2' })
  api.returnTo('x')
  await page.login()
  expect(calls('/dev/mini/login')[1]).toMatchObject({
    data: { account: 'admin' },
    header: { 'X-Panmi-Pair': 'pair', Authorization: 'Bearer token1' },
  })
  expect(calls('/me').pop()?.header?.Authorization).toBe('Bearer token2')
  expect(api.pending()).toBe('')
  expect(host.login).not.toHaveBeenCalled()
})
it('短列表进入视口后自动续页，隐藏、筛选和换词后丢弃旧回调', async () => {
  const p = await mount('search')
  await p.onShow()
  intercept = (op) => {
    if (!op.url.includes('/search?')) return false
    if (op.url.includes('cursor=')) ok(op, { items: [row(2)] })
    else ok(op, { items: [row(1)], nextCursor: 'second' })
    return true
  }
  await p.hot(tap('星空'))
  expect(p.data.paged).toBe(false)
  const first = host.createIntersectionObserver.mock.results.slice(-1)[0].value!
  expect(first.relativeToViewport).toHaveBeenCalledWith({ bottom: 240 })
  const notify = first.observe.mock.calls[0][1]
  notify({ intersectionRatio: 0 })
  p.open()
  expect(first.disconnect).toHaveBeenCalledOnce()
  notify({ intersectionRatio: 1 })
  p.close()
  p.onHide()
  await p.onReachBottom()
  expect(calls('/search?')).toHaveLength(1)
  await p.onShow()
  const current = host.createIntersectionObserver.mock.results.slice(-1)[0].value!
  const enter = current.observe.mock.calls[0][1]
  enter({ intersectionRatio: 1 })
  enter({ intersectionRatio: 1 })
  await vi.waitFor(() => expect(p.data.paged).toBe(true))
  expect(p.data.more).toBe(false)
  expect(p.data.rows).toHaveLength(2)
  expect(calls('/search?')).toHaveLength(2)
  await p.hot(tap('新词'))
  expect(p.data.paged).toBe(false)
  p.onUnload()
  enter({ intersectionRatio: 1 })
  expect(calls('/search?')).toHaveLength(3)
})
it('游客热词、组合筛选草稿、换词重置、20 条续页和返回定位', async () => {
  const p = await mount('search')
  await p.onShow()
  expect(p.data.hot).toEqual(['星空'])
  expect(p.data.drives).toHaveLength(1)
  p.submit()
  expect(host.showToast).toHaveBeenCalled()
  await p.hot(tap('星空'))
  expect(p.data.rows).toHaveLength(20)
  expect(p.data.rows[0]).toMatchObject({ size: '2.0 GB', label: 'unknown' })
  expect(p.data.rows[1]).toMatchObject({ date: '', size: '' })
  p.open()
  p.choose(tap('a', 'types'))
  p.close()
  expect(calls('/search?')).toHaveLength(1)
  p.open()
  expect(p.data.draft.types).toEqual([])
  p.choose(tap('a', 'types'))
  p.choose(tap('a', 'types'))
  p.choose(tap('', 'types'))
  p.reset()
  p.choose(tap('a', 'types'))
  p.choose(tap('b', 'types'))
  p.choose(tap('week', 'range'))
  p.choose(tap('relevance', 'sort'))
  await p.apply()
  expect(calls('/search?').slice(-1)[0]?.url).toContain('range=week&sort=relevance&type=a&type=b')
  await Promise.all([p.onReachBottom(), p.onReachBottom()])
  expect(calls('/search?')).toHaveLength(3)
  expect(calls('/search?').slice(-1)[0]?.url).toContain('cursor=c%2B%2F%3D')
  expect(p.data.rows[24].id).toBe('25')
  p.detail(tap('25'))
  expect(host.navigateTo).toHaveBeenCalledWith({ url: '/basic/detail/index?id=25' })
  p.onHide()
  await p.onShow()
  expect(p.data.rows).toHaveLength(40)
  expect(host.pageScrollTo).toHaveBeenCalledTimes(2)
  p.input(input(' 新词 '))
  await p.submit()
  expect(p.data.filtered).toBe(false)
  await p.clear()
  expect(p.data.query).toBe('')
  p.onUnload()
})
it('全部按网盘预览，查看全部复用快照，续页和详情返回保留网盘与计数', async () => {
  config.panTypes.push({ code: 'b', label: '夸克网盘', enabled: true })
  const page = await mount('search')
  await page.onShow()
  const summary = { snapshot: 's+/=', typeCounts: { a: 2, b: 25 } }
  const b = { ...row(1), title: '学习 C++ 和 c++', type: 'b' }
  intercept = (o) => {
    const params = new URL(o.url).searchParams
    if (params.has('cursor')) ok(o, { items: [{ ...b, id: '5' }] })
    else if (params.has('type')) ok(o, { ...summary, items: [b], nextCursor: 'next' })
    else ok(o, { ...summary, grouped: true, items: [row(2), b, row(3)] })
    return true
  }
  await page.hot(tap('C++'))
  expect(calls('/search?')[0].url).toContain('group=drive')
  expect(page.data.groups).toEqual([
    { code: 'a', label: '云盘', count: 2, indexes: [0, 2] },
    { code: 'b', label: '夸克网盘', count: 25, indexes: [1] },
  ])
  expect(page.data.rows[1].parts).toEqual(['学习 ', 'C++', ' 和 ', 'c++', ''])
  expect(page.data.total).toBe(27)
  await page.selectDrive(tap('b'))
  await page.selectDrive(tap('b'))
  expect(calls('/search?')).toHaveLength(2)
  expect(calls('/search?')[1].url).toContain('type=b&snapshot=s%2B%2F%3D')
  expect(page.data.tabs[1]).toMatchObject({ selected: true, label: '夸克', count: 25 })
  expect(page.data.groups).toEqual([])
  await page.onReachBottom()
  expect(calls('/search?')[2].url).toContain('type=b&cursor=next')
  expect(calls('/search?')[2].url).not.toContain('snapshot')
  page.onHide()
  await page.onShow()
  expect(page.data.rows).toHaveLength(2)
  expect(page.data.total).toBe(27)
  expect(host.pageScrollTo).toHaveBeenCalledTimes(2)
  await page.selectDrive(tap(''))
  expect(page.data.groups).toHaveLength(2)
  expect(page.data.allSelected).toBe(true)
  expect(calls('/search?')[3].url).toContain('group=drive&snapshot=')
  page.openChoice(tap('range'))
  await page.pick(tap('week'))
  page.openChoice(tap('sort'))
  await page.pick(tap('relevance'))
  expect(calls('/search?')[5].url).toContain('range=week&sort=relevance&group=drive&snapshot=')
  page.open()
  expect(page.data.draft).toEqual({ types: [], range: 'week', sort: 'relevance' })
})
it('分组缺少计数时显示零，重复搜索保留排序，打开中的弹层不能被覆盖', async () => {
  const page = await mount('search')
  await page.onShow()
  intercept = (o) => {
    ok(o, { items: [row(1)], grouped: true, typeCounts: {} })
    return true
  }
  await page.hot(tap('星空'))
  expect(page.data.tabs[0].count).toBe(0)
  expect(page.data.groups[0].count).toBe(0)
  page.openChoice(tap('sort'))
  page.open()
  expect(page.data.panel).toBe('sort')
  await page.pick(tap('relevance'))
  await page.hot(tap('星空'))
  expect(page.data.sortIndex).toBe(1)
  expect(calls('/search?')).toHaveLength(3)
  expect(calls('/search?')[2].url).toContain('sort=relevance')
})

it('时间和排序弹层互斥，取消、重复点选和切后台不重查，选中后与完整筛选同步', async () => {
  const page = await mount('search')
  await page.onShow()
  await page.hot(tap('星空'))
  page.openChoice(tap('range'))
  expect(page.data.panel).toBe('range')
  await page.onReachBottom()
  page.close()
  await page.pick(tap('day'))
  page.openChoice(tap('sort'))
  expect(page.data.panel).toBe('sort')
  await page.pick(tap('latest'))
  expect(page.data.panel).toBe(false)
  expect(host.pageScrollTo).toHaveBeenCalledTimes(1)
  expect(calls('/search?')).toHaveLength(1)
  page.openChoice(tap('range'))
  await page.pick(tap('month'))
  expect(page.data).toMatchObject({ panel: false, rangeIndex: 3, sortIndex: 0 })
  page.openChoice(tap('sort'))
  await page.pick(tap('relevance'))
  expect(page.data).toMatchObject({ panel: false, rangeIndex: 3, sortIndex: 1 })
  page.open()
  expect(page.data.draft).toEqual({ types: [], range: 'month', sort: 'relevance' })
  page.openChoice(tap('range'))
  expect(page.data.panel).toBe('filters')
  page.reset()
  await page.apply()
  expect(page.data).toMatchObject({ panel: false, rangeIndex: 0, sortIndex: 0 })
  page.openChoice(tap('sort'))
  page.onHide()
  expect(page.data.panel).toBe(false)
  await page.onShow()
  expect(calls('/search?')).toHaveLength(4)
  page.onUnload()
})
it('先改关键词再点网盘、时间或筛选确定，使用新词和选定条件，不沿用旧快照', async () => {
  const page = await mount('search')
  await page.onShow()
  intercept = (op) => {
    ok(op, { items: [row(2)], snapshot: 'snapshot', typeCounts: { a: 1 } })
    return true
  }
  await page.hot(tap('星空'))
  page.input(input(' 太阳 '))
  await page.selectDrive(tap('a'))
  page.input(input('月亮'))
  page.openChoice(tap('range'))
  await page.pick(tap('week'))
  page.input(input('行星'))
  page.open()
  page.choose(tap('relevance', 'sort'))
  await page.apply()
  const searches = calls('/search?')
    .slice(1)
    .map((op) => new URL(op.url).searchParams)
  expect(searches.map((params) => params.get('keyword'))).toEqual(['太阳', '月亮', '行星'])
  for (const params of searches) {
    expect(params.get('type')).toBe('a')
    expect(params.has('snapshot')).toBe(false)
  }
  expect(page.data).toMatchObject({ word: '行星', query: '行星', rangeIndex: 2, sortIndex: 1 })
  page.onUnload()
})
it('重选当前时间和排序时也提交修改过的关键词，词和条件都没变才跳过', async () => {
  const page = await mount('search')
  await page.onShow()
  await page.hot(tap('星空'))
  for (const [key, value, word] of [
    ['sort', 'latest', '太阳'],
    ['range', 'all', '月亮'],
  ]) {
    page.input(input(word))
    page.openChoice(tap(key))
    await page.pick(tap(value))
    expect(page.data).toMatchObject({ query: word, word, panel: false })
    page.openChoice(tap(key))
    await page.pick(tap(value))
  }
  expect(calls('/search?').map((op) => new URL(op.url).searchParams.get('keyword'))).toEqual([
    '星空',
    '太阳',
    '月亮',
  ])
  page.onUnload()
})

it('清空输入后恢复原条件，取消暂存并恢复条数，不重复搜索', async () => {
  const page = await mount('search')
  await page.onShow()
  intercept = (op) => {
    ok(op, { items: [row(2)], typeCounts: { a: 5 }, total: 5 })
    return true
  }
  await page.hot(tap('星空'))
  page.input(input(''))
  page.openChoice(tap('range'))
  await page.pick(tap('week'))
  expect(page.data).toMatchObject({ pendingFilter: true, total: '' })
  page.openChoice(tap('range'))
  await page.pick(tap('all'))
  expect(page.data).toMatchObject({ panel: false, pendingFilter: false, total: 5, rangeIndex: 0 })
  page.openChoice(tap('sort'))
  await page.pick(tap('latest'))
  expect(page.data).toMatchObject({ panel: false, pendingFilter: false, total: 5 })
  expect(calls('/search?')).toHaveLength(1)
  expect(host.pageScrollTo).toHaveBeenCalledTimes(1)
  page.onUnload()
})

it('清空输入后重选当前排序或原样确认，不把旧网盘和时间带到新词', async () => {
  const page = await mount('search')
  await page.onShow()
  await page.hot(tap('星空'))
  await page.selectDrive(tap('a'))
  page.openChoice(tap('range'))
  await page.pick(tap('week'))
  page.input(input('  '))
  page.openChoice(tap('sort'))
  await page.pick(tap('latest'))
  expect(page.data.pendingFilter).toBe(false)
  page.open()
  await page.apply()
  expect(page.data).toMatchObject({ panel: false, pendingFilter: false, rangeIndex: 2 })
  page.input(input('月亮'))
  await page.submit()
  const params = new URL(calls('/search?').slice(-1)[0]!.url).searchParams
  expect(params.get('keyword')).toBe('月亮')
  expect(params.get('range')).toBe('all')
  expect(params.has('type')).toBe(false)
  page.onUnload()
})

it('清空输入后暂存各入口的筛选，旧列表翻页不串条件，新词提交后生效', async () => {
  const page = await mount('search')
  await page.onShow()
  await page.hot(tap('星空'))
  page.input(input(''))
  page.openChoice(tap('range'))
  await page.pick(tap('week'))
  await page.selectDrive(tap('a'))
  page.open()
  expect(page.data.draft).toEqual({ types: ['a'], range: 'week', sort: 'latest' })
  page.choose(tap('relevance', 'sort'))
  await page.apply()
  expect(page.data).toMatchObject({ pendingFilter: true, word: '', panel: false, query: '星空' })
  expect(calls('/search?')).toHaveLength(1)
  await page.onReachBottom()
  expect(calls('/search?')[1].url).toContain('range=all&sort=latest&cursor=')
  page.input(input('月亮'))
  await page.submit()
  expect(page.data).toMatchObject({ pendingFilter: false, query: '月亮', rangeIndex: 2, sortIndex: 1 })
  expect(calls('/search?')[2].url).toContain('range=week&sort=relevance&type=a')
  page.input(input('  '))
  await page.selectDrive(tap(''))
  page.input(input('月亮'))
  await page.selectDrive(tap('a'))
  expect(page.data.pendingFilter).toBe(false)
  expect(calls('/search?')).toHaveLength(3)
  page.onUnload()
})

it('快速切换网盘忽略旧回包，筛选快照失效按当前条件重新搜索', async () => {
  const page = await mount('search')
  await page.onShow()
  host.request.mockImplementationOnce((o) => {
    ok(o, { items: [row(2)], snapshot: 'old', typeCounts: { a: 1 } })
    return { abort: vi.fn() }
  })
  await page.hot(tap('星空'))
  const abort = vi.fn()
  host.request.mockImplementationOnce(() => ({ abort }))
  const slow = page.selectDrive(tap('a'))
  expect(page.data.rows[0].id).toBe('2')
  expect(page.data.loading).toBe('search')
  host.request.mockImplementationOnce((o) => {
    fail(o, 'CURSOR_INVALID')
    return { abort: vi.fn() }
  })
  await page.selectDrive(tap(''))
  expect(abort).toHaveBeenCalledOnce()
  expect(calls('/search?')[3].url).not.toContain('snapshot')
  ok(calls('/search?')[1], { items: [row(55)] })
  await slow
  expect(page.data.allSelected).toBe(true)
  expect(page.data.rows).toHaveLength(20)
})
it.each(['next', 'filter', 'retry'])(
  '轮询被拒或到期后保留结果，%s 直接重搜且不重复请求旧凭证',
  async (action) => {
    vi.useFakeTimers()
    try {
      const page = await mount('search')
      await page.onShow()
      let requests = 0
      intercept = (o) => {
        requests++
        if (requests === 1)
          ok(o, {
            items: [row(1)],
            running: true,
            snapshot: 'old',
            nextCursor: action === 'retry' ? undefined : 'cursor',
            remainingMs: action === 'retry' ? 2500 : 280000,
          })
        else if (o.url.includes('poll=1')) fail(o, 'CURSOR_INVALID')
        else if (action === 'next' && requests === 3) o.fail()
        else ok(o, { items: [row(2)], snapshot: 'fresh' })
        return true
      }
      await page.hot(tap('课程'))
      await vi.advanceTimersByTimeAsync(10000)
      const before = action === 'retry' ? 1 : 2
      expect(requests).toBe(before)
      expect(page.data.running).toBe(false)
      expect(page.data.rows[0].id).toBe('1')
      if (action === 'filter') await page.selectDrive(tap('a'))
      else if (action === 'retry') {
        expect(page.data.error).toContain('过期')
        await page.retry()
      } else {
        await page.onReachBottom()
        expect(page.data.rows[0].id).toBe('1')
        expect(page.data.error).toContain('网络')
        await page.retry()
      }
      expect(requests).toBe(before + (action === 'next' ? 2 : 1))
      for (const request of calls('/search?').slice(before))
        expect(request.url).not.toMatch(/cursor=|snapshot=|poll=/)
      expect(page.data.rows.map((item) => item.id)).toEqual(['2'])
      page.onUnload()
    } finally {
      vi.useRealTimers()
    }
  },
)
it.each(['empty', 'grouped'])(
  '时钟偏快且进度失效，%s 保留重试入口跨前后台并只重新首搜一次',
  async (mode) => {
    vi.useFakeTimers()
    vi.setSystemTime(Date.now() + 301000)
    try {
      const page = await mount('search')
      await page.onShow()
      let recovered = false
      intercept = (o) => {
        if (recovered) ok(o, { snapshot: 'new', items: [row(2)], running: false, total: 1 })
        else if (o.url.includes('poll=1')) fail(o, 'CURSOR_INVALID')
        else if (o.url.includes('type=a'))
          ok(o, {
            snapshot: 's',
            items: [],
            running: true,
            typeCounts: { b: 1 },
            total: 0,
            nextCursor: 'late',
          })
        else
          ok(o, {
            snapshot: 's',
            items: [row(1)],
            grouped: true,
            total: 1,
            typeCounts: { a: 1 },
            running: true,
          })
        return true
      }
      await page.hot(tap('课程'))
      if (mode === 'empty') await page.selectDrive(tap('a'))
      await vi.advanceTimersByTimeAsync(2600)
      const n = mode === 'empty' ? 3 : 2
      expect(calls('/search?')).toHaveLength(n)
      expect(calls('/search?')[n - 1].url).toContain('poll=1')
      expect(page.data.error).toContain('过期')
      expect(page.data.running).toBe(false)
      expect(page.data.more).toBe(false)
      page.onHide()
      await page.onShow()
      await vi.advanceTimersByTimeAsync(4000)
      expect(page.data.error).toContain('过期')
      expect(page.data.rows).toHaveLength(mode === 'empty' ? 0 : 1)
      expect(calls('/search?')).toHaveLength(n)
      recovered = true
      await page.retry()
      expect(calls('/search?')).toHaveLength(n + 1)
      const url = calls('/search?')[n].url
      expect(url).not.toMatch(/cursor=|snapshot=|poll=/)
      expect(url).toContain(mode === 'empty' ? 'type=a' : 'group=drive')
      expect(page.data.error).toBe('')
      expect(page.data.rows[0].id).toBe('2')
      page.onUnload()
    } finally {
      vi.useRealTimers()
    }
  },
)
it('筛选快照被拒后最多重搜一次，新条件失败时不展示旧条件的结果', async () => {
  const page = await mount('search')
  await page.onShow()
  intercept = (o) => {
    ok(o, { items: [row(1)], snapshot: 'old' })
    return true
  }
  await page.hot(tap('课程'))
  intercept = (o) => {
    fail(o, 'CURSOR_INVALID')
    return true
  }
  await page.selectDrive(tap('a'))
  const searches = calls('/search?')
  expect(searches).toHaveLength(3)
  expect(searches[1].url).toContain('snapshot=old')
  expect(searches[2].url).not.toContain('snapshot')
  expect(page.data.rows).toHaveLength(0)
  expect(page.data.error).not.toBe('')
  page.onUnload()
})
it('续页失败手动重试，重复行合并，游标失效重查首页', async () => {
  const p = await mount('search')
  await p.hot(tap('a'))
  intercept = (o) => {
    o.fail()
    return true
  }
  await p.onReachBottom()
  expect(p.data.error).toBe('网络连接失败')
  await p.onReachBottom()
  intercept = (o) => {
    ok(o, { items: [row(20), row(21)], nextCursor: 'next' })
    return true
  }
  await p.retry()
  expect(p.data.rows).toHaveLength(21)
  expect(patches.mock.lastCall![0]).not.toHaveProperty('rows')
  expect(patches.mock.lastCall![0]['rows[20]'].id).toBe('21')
  intercept = (o) => {
    if (!o.url.includes('cursor')) return false
    fail(o, 'CURSOR_INVALID')
    return true
  }
  const recover = p.onReachBottom()
  p.input(input('刚输入的词'))
  await recover
  expect(p.data).toMatchObject({ word: '刚输入的词', query: 'a' })
  expect(p.data.rows).toHaveLength(20)
  expect(p.data.error).toBe('')
  intercept = (o) => {
    o.fail()
    return true
  }
  await p.hot(tap('b'))
  intercept = () => false
  await p.retry()
  expect(p.data.rows).toHaveLength(20)
})
it('切词、清空和离开时取消未完成的搜索，首搜覆盖最长聚合窗口，续页重试不并发', async () => {
  const p = await mount('search')
  await p.onShow()
  const hold = () => {
    const abort = vi.fn()
    host.request.mockImplementationOnce(() => ({ abort }))
    return abort
  }
  const firstAbort = hold()
  const first = p.hot(tap('慢'))
  expect(calls('/search?')[0].timeout).toBe(35000)
  const secondAbort = hold()
  const second = p.hot(tap('新'))
  expect(firstAbort).toHaveBeenCalledOnce()
  calls('/search?')[0].fail()
  await first
  await p.clear()
  expect(secondAbort).toHaveBeenCalledOnce()
  calls('/search?')[1].fail()
  await second
  await p.hot(tap('分页'))
  const moreAbort = hold()
  const more = p.onReachBottom()
  expect(calls('/search?')[3].timeout).toBe(15000)
  await p.retry()
  expect(calls('/search?')).toHaveLength(4)
  p.onHide()
  expect(moreAbort).toHaveBeenCalledOnce()
  calls('/search?')[3].fail()
  await more
  expect(p.data.error).toBe('')
  expect(p.data.rows).toHaveLength(20)
})
it('切词和隐藏后不回填迟到的结果、错误或热词', async () => {
  const p = await mount('search')
  const queue: Request[] = []
  intercept = (o) => {
    queue.push(o)
    return true
  }
  const home = p.onShow(),
    first = p.hot(tap('a')),
    second = p.hot(tap('b'))
  intercept = () => false
  await p.hot(tap('c'))
  ok(queue[0], config)
  ok(queue[1], { items: ['旧'] })
  ok(queue[2], { items: [] })
  queue[3].fail()
  await Promise.all([home, first, second])
  expect(p.data.query).toBe('c')
  expect(p.data.rows.length).toBe(20)
  expect(p.data.hot).toEqual([])
  intercept = (o) => {
    o.fail()
    return true
  }
  await p.clear()
  expect(p.data.error).toContain('网络')
  const late = p.retry()
  p.onHide()
  await late
  expect(p.data.error).toBe('')
})
it('第25项登录、签到、涨价、兑换、确认、复制及退出，拒绝隐式扣分和重复操作', async () => {
  const p = await mount('search')
  await p.hot(tap('星空'))
  await p.onReachBottom()
  p.onHide()
  const d = await mount('detail')
  await d.onShow()
  await d.unlock()
  expect(host.login).not.toHaveBeenCalled()
  await Promise.all([d.login(), d.login()])
  expect(host.login).toHaveBeenCalledTimes(1)
  expect(d.data.balance).toBe(0)
  expect(calls('/auth/mini/session')[0]).toMatchObject({
    method: 'POST',
    data: { code: 'once' },
    header: {},
  })
  await d.unlock()
  d.credits()
  d.onUnload()
  expect(host.switchTab).toHaveBeenCalledWith({ url: '/basic/account/index' })
  const a = await mount('account')
  await a.onShow()
  expect(a.data.nickname).toBe('读者')
  expect(JSON.stringify(a.data)).not.toContain('secret')
  await Promise.all([a.sign(), a.sign()])
  expect(a.data.signedToday).toBe(true)
  expect(a.data.balance).toBe(1)
  cost = 2
  a.resume()
  a.onHide()
  expect(host.navigateTo).toHaveBeenCalledWith({ url: '/basic/detail/index?id=25' })
  await d.onShow()
  expect(d.data.cost).toBe(2)
  d.credits()
  d.onHide()
  await a.onShow()
  a.open()
  a.input(input('bad!'))
  await a.redeem()
  expect(a.data.notice).toContain('有效')
  a.close()
  a.open()
  a.input(input('PANMI'))
  await a.redeem()
  expect(a.data).toMatchObject({ balance: 3, panel: false, code: '', resume: '25' })
  a.resume()
  a.onHide()
  await d.onShow()
  expect(calls('/unlock')).toHaveLength(0)
  await Promise.all([d.unlock(), d.unlock()])
  await d.unlock()
  expect(calls('/unlock')).toHaveLength(1)
  expect(calls('/unlock')[0]).toMatchObject({
    header: { Authorization: 'Bearer secret' },
    data: { expectedCost: 2 },
  })
  expect(d.data.balance).toBe(1)
  d.copy()
  expect(host.setClipboardData.mock.lastCall![0].data).toBe('https://share.test 提取码：AB12')
  host.setClipboardData.mock.lastCall![0].fail()
  expect(d.data.manual).toBe('https://share.test 提取码：AB12')
  d.copy()
  const retry = host.setClipboardData.mock.lastCall![0]
  retry.success!()
  expect(d.data.copyStatus).toBe('success')
  d.copyUrl()
  const plain = host.setClipboardData.mock.lastCall![0]
  expect(plain.data).toBe('https://share.test')
  plain.fail()
  expect(d.data.manual).toBe('https://share.test')
  d.onHide()
  retry.success!()
  expect(d.data.copyStatus).toBe('')
  expect(d.data.hasShare).toBe(false)
  expect(d.data.manual).toBe('')
  expect(d.data.link).toBeNull()
  pin = undefined
  await d.onShow()
  d.copy()
  expect(host.setClipboardData.mock.lastCall![0].data).toBe('https://share.test')
  d.onUnload()
  await p.onShow()
  expect(p.data.rows[24]).not.toHaveProperty('isUnlocked')
  p.onHide()
  await a.onShow()
  a.about()
  expect(host.navigateTo).toHaveBeenCalledWith({ url: '/basic/about/index', fail: expect.any(Function) })
  await a.logout()
  expect(calls('/auth/mini/session')[1]).toMatchObject({
    method: 'DELETE',
    header: { Authorization: 'Bearer secret' },
  })
  expect(a.data.nickname).toBe('')
  await p.onShow()
  expect(p.data.rows[24]).not.toHaveProperty('isUnlocked')
  expect(
    calls('/api/').some((o) => /transactions|report|messages|unlocked|tools|admin|advert/.test(o.url)),
  ).toBe(false)
  a.onUnload()
})

it('未配置预览、微信取消、登录和获取报价断线均可重试', async () => {
  vi.doMock('../src/config', () => ({ apiBase: '', local: null, preview: null }))
  const d = await mount('detail')
  await d.onShow()
  expect(d.data.error).toContain('离线')
  await d.login()
  expect(d.data.notice).toContain('离线')
  expect(host.request).not.toHaveBeenCalled()
})
it('取消登录、会话失效、封禁与注销断线均清除私有数据', async () => {
  const a = await mount('account')
  await a.onShow()
  host.login.mockImplementationOnce((o) => o.fail())
  await a.login()
  expect(a.data.notice).toContain('登录失败')
  config.points = undefined
  await a.login()
  expect(a.data.points).toBe(0)
  intercept = (o) => {
    if (!o.url.endsWith('/me')) return false
    fail(o, 'LOGIN_REQUIRED', 401)
    return true
  }
  await a.onShow()
  expect(a.data.nickname).toBe('')
  expect(a.data.error).toBe('LOGIN_REQUIRED')
  intercept = () => false
  await a.login()
  intercept = (o) => {
    fail(o, 'USER_BANNED', 403)
    return true
  }
  await a.sign()
  expect(a.data.logged).toBe(false)
  intercept = () => false
  await a.login()
  intercept = (o) => {
    o.fail()
    return true
  }
  await a.logout()
  expect(a.data.notice).toContain('未确认')
})
it('签到与兑换冲突不自动重试，用户再次确认后更换请求键', async () => {
  const me = await mount('account')
  await me.login()
  for (const action of ['sign', 'redeem'] as const) {
    const path = '/points/' + (action === 'sign' ? 'signin' : 'redeem')
    if (action === 'redeem') {
      me.open()
      me.input(input('ABC'))
    }
    intercept = (op) => {
      fail(op, 'IDEMPOTENCY_CONFLICT', 409)
      return true
    }
    await me[action]()
    expect(calls(path)).toHaveLength(1)
    intercept = () => false
    await me[action]()
    expect(calls(path)[1].header!['Idempotency-Key']).not.toBe(calls(path)[0].header!['Idempotency-Key'])
  }
  me.onUnload()
})
it('北京时间零点重置签到，切后台清理定时器，跨日返回复核余额', async () => {
  vi.useFakeTimers()
  try {
    vi.setSystemTime(new Date('2026-12-22T23:59:59+08:00'))
    const me = await mount('account')
    signed = true
    await me.login()
    await me.sign()
    expect(calls('/points/signin')).toHaveLength(0)
    me.onHide()
    expect(vi.getTimerCount()).toBe(0)
    await me.onShow()
    me.open()
    me.input(input('DRAFT'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(me.data).toMatchObject({ signedToday: false, code: 'DRAFT', panel: true })
    me.close()
    await me.sign()
    me.onHide()
    signed = false
    await me.onShow()
    expect(me.data.signedToday).toBe(false)
    expect(calls('/points/balance')).toHaveLength(3)
    me.onUnload()
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})

it.each(['success', 'retry', 'racing'])('空列表中断时手动续读，部分校时不提前失效 %s', async (mode) => {
  vi.useFakeTimers()
  vi.stubGlobal('performance', undefined)
  const page = await mount('search')
  try {
    await page.onShow()
    let attempts = 0
    let recovery: Request | undefined
    let online = false
    intercept = (o) => {
      if (o.url.includes('poll=1')) {
        if (online) recovery = o
        else o.fail()
      } else if (o.url.includes('cursor=late')) {
        attempts++
        if (mode === 'retry' && attempts === 1) o.fail()
        else ok(o, { snapshot: 's', items: [row(3)], running: false, total: 1, typeCounts: { a: 1 } })
      } else if (o.url.includes('type=a'))
        ok(o, {
          snapshot: 's',
          items: [],
          running: true,
          total: 0,
          typeCounts: { b: 1 },
          nextCursor: 'late',
        })
      else
        ok(o, {
          snapshot: 's',
          items: [row(2)],
          grouped: true,
          running: true,
          total: 1,
          typeCounts: { b: 1 },
        })
      return true
    }
    await page.hot(tap('abc'))
    await page.selectDrive(tap('a'))
    await vi.advanceTimersByTimeAsync(5000)
    vi.setSystemTime(Date.now() - 300000)
    await vi.advanceTimersByTimeAsync(8000)
    vi.setSystemTime(Date.now() + 297000)
    await vi.advanceTimersByTimeAsync(21000)
    expect(page.data.running).toBe(true)
    await vi.advanceTimersByTimeAsync(1000)
    expect(calls('poll=1')).toHaveLength(14)
    expect(page.data).toMatchObject({ rows: [], interrupted: true, more: true, error: '' })
    if (mode === 'racing') {
      online = true
      host.onNetworkStatusChange.mock.lastCall![0]({ isConnected: true })
      await vi.advanceTimersByTimeAsync(1)
      expect(recovery).toBeDefined()
    }
    await page.onReachBottom()
    if (mode === 'retry') {
      expect(page.data.error).toContain('网络')
      await page.retry()
    }
    if (recovery)
      ok(recovery, {
        snapshot: 's',
        items: [row(9)],
        running: false,
        total: 1,
        typeCounts: { a: 1 },
        remainingMs: 0,
      })
    await vi.advanceTimersByTimeAsync(5000)
    expect(page.data.rows.map((item) => item.id)).toEqual([row(3).id])
    expect(page.data).toMatchObject({ interrupted: false, more: false, running: false, error: '' })
    expect(calls('cursor=late')).toHaveLength(mode === 'retry' ? 2 : 1)
    expect(
      calls('type=a').filter((r) => !r.url.includes('cursor=') && !r.url.includes('poll=1')),
    ).toHaveLength(1)
  } finally {
    page.onUnload()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})

it.each(['next', 'retry', 'rollback'])('进度中断不阻止正常续页，回拨也按原窗口停止 %s', async (mode) => {
  vi.useFakeTimers()
  try {
    const page = await mount('search')
    await page.onShow()
    let attempts = 0
    intercept = (o) => {
      if (o.url.includes('poll=1')) o.fail()
      else if (o.url.includes('cursor=c')) {
        attempts++
        if (mode === 'retry' && attempts === 1) o.fail()
        else ok(o, { items: [row(21)], running: false, total: 21, typeCounts: { a: 21 }, snapshot: 's' })
      } else
        ok(o, {
          items: Array.from({ length: 20 }, (_, i) => row(i + 1)),
          running: true,
          total: 21,
          typeCounts: { a: 21 },
          snapshot: 's',
          nextCursor: 'c',
        })
      return true
    }
    await page.hot(tap('abc'))
    await page.selectDrive(tap('a'))
    await vi.advanceTimersByTimeAsync(5000)
    if (mode === 'rollback') vi.setSystemTime(Date.now() - 300000)
    await vi.advanceTimersByTimeAsync(34000)
    expect(calls('poll=1')).toHaveLength(14)
    expect(page.data).toMatchObject({ running: false, more: true, error: '', interrupted: true })
    await page.onReachBottom()
    if (mode === 'retry') {
      expect(page.data.error).toContain('网络')
      await page.retry()
    }
    expect(page.data.rows).toHaveLength(21)
    expect(page.data).toMatchObject({ error: '', more: false, interrupted: false })
    host.onNetworkStatusChange.mock.lastCall![0]({ isConnected: true })
    await vi.advanceTimersByTimeAsync(10000)
    expect(calls('poll=1')).toHaveLength(14)
    page.onUnload()
  } finally {
    vi.useRealTimers()
  }
})
it('分组轮询携带预览版本，原样响应保留卡片并收紧期限，切换条件不复用版本', async () => {
  vi.useFakeTimers()
  try {
    const page = await mount('search')
    await page.onShow()
    const p = {
      snapshot: 'task',
      grouped: true,
      running: true,
      total: 1,
      typeCounts: { a: 1 },
      progressVersion: 'a'.repeat(24),
    }
    intercept = (o) => {
      if (o.url.includes('poll=1')) ok(o, { ...p, items: [], remainingMs: 1100 })
      else ok(o, { ...p, items: [row(1)] })
      return true
    }
    await page.hot(tap('abc'))
    patches.mockClear()
    await vi.advanceTimersByTimeAsync(2500)
    expect(calls('poll=1')[0].url).toContain('progressVersion=' + p.progressVersion)
    expect(patches).not.toHaveBeenCalled()
    expect(page.data.rows).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1200)
    await page.selectDrive(tap('a'))
    expect(calls('type=a')[0].url).not.toMatch(/progressVersion|snapshot=/)
    page.onUnload()
  } finally {
    vi.useRealTimers()
  }
})

it.each(['page', 'session'])('进度恢复与前台错误相遇时按原操作重试 %s', async (kind) => {
  vi.useFakeTimers()
  try {
    if (kind === 'session') {
      const me = await mount('account')
      await me.login()
      me.onUnload()
    }
    const page = await mount('search')
    await page.onShow()
    let offline = false
    intercept = (o) => {
      if (!o.url.includes('/search?')) return false
      if (offline) o.fail()
      else if (o.url.includes('cursor=c'))
        ok(o, { items: [row(3)], running: false, total: 2, typeCounts: { a: 2 }, snapshot: 's' })
      else
        ok(o, {
          items: [row(2)],
          running: !o.url.includes('poll=1'),
          total: 2,
          typeCounts: { a: 2 },
          snapshot: 's',
          nextCursor: 'c',
        })
      return true
    }
    await page.hot(tap('abc'))
    offline = true
    if (kind === 'page') await page.onReachBottom()
    await vi.advanceTimersByTimeAsync(38000)
    const n = calls('/search?').length
    if (kind === 'session') {
      page.onHide()
      host.request.mockImplementationOnce((op) => {
        op.fail()
        return { abort: vi.fn() }
      })
      await page.onShow()
    }
    expect(page.data.error).toContain('网络')
    offline = false
    const network = host.onNetworkStatusChange.mock.lastCall![0]
    network({ isConnected: true })
    network({ isConnected: true })
    await vi.advanceTimersByTimeAsync(5)
    expect(page.data.error).toContain('网络')
    if (kind === 'session') {
      expect(calls('/search?')).toHaveLength(n)
      await page.retry()
      await vi.advanceTimersByTimeAsync(5)
      expect(calls('/me?avatar=0')).toHaveLength(2)
    } else {
      expect(calls('/search?')).toHaveLength(n + 1)
      await page.retry()
      expect(calls('/search?')[n + 1].url).toContain('cursor=c')
      expect(page.data.rows).toHaveLength(2)
    }
    expect(calls('/search?')[n].url).toContain('snapshot=s&poll=1')
    expect(page.data.error).toBe('')
    page.onUnload()
  } finally {
    vi.useRealTimers()
  }
})

it('相同轮询跳过 setData，仅数量变化不重发预览，下架补位时替换同长度行', async () => {
  vi.useFakeTimers()
  try {
    const page = await mount('search')
    await page.onShow()
    let frame = {
      snapshot: 'task',
      running: true,
      grouped: true,
      items: [{ ...row(1), type: 'a' }, row(2), row(3)],
      typeCounts: { a: 3 },
      total: 3,
      removed: [] as string[],
    }
    intercept = (o) => {
      ok(o, frame)
      return true
    }
    await page.hot(tap('课程'))
    patches.mockClear()
    await vi.advanceTimersByTimeAsync(5000)
    expect(patches).not.toHaveBeenCalled()
    frame = { ...frame, typeCounts: { a: 4 }, total: 4, items: [...frame.items, row(4)] }
    await vi.advanceTimersByTimeAsync(2500)
    expect(patches).toHaveBeenCalledTimes(1)
    expect(patches.mock.lastCall![0]).not.toHaveProperty('rows')
    expect(patches.mock.lastCall![0]).toEqual({
      matches: 4,
      total: 4,
      'groups[0].count': 4,
      'tabs[0].count': 4,
    })
    expect(page.data.groups[0].count).toBe(4)
    expect(page.data.tabs[0].count).toBe(4)
    frame = { ...frame, items: [row(2), row(3), row(4)] }
    await vi.advanceTimersByTimeAsync(2500)
    expect(patches).toHaveBeenCalledTimes(1)
    frame = { ...frame, removed: [row(1).id], items: [row(2), row(3), row(4)] }
    await vi.advanceTimersByTimeAsync(2500)
    expect(page.data.rows.map((r) => r.id)).toEqual([row(2).id, row(3).id, row(4).id])
    patches.mockClear()
    await vi.advanceTimersByTimeAsync(2500)
    expect(patches).not.toHaveBeenCalled()
    frame = { ...frame, running: false }
    await vi.advanceTimersByTimeAsync(2500)
    expect(page.data.running).toBe(false)
    expect(patches.mock.lastCall![0]).toEqual({ running: false })
    page.onUnload()
  } finally {
    vi.useRealTimers()
  }
})
it('后台跨日后已在其他端签到，昨日定时器不会撤销最新状态', async () => {
  vi.useFakeTimers()
  try {
    vi.setSystemTime(new Date('2026-12-22T23:59:59+08:00'))
    const me = await mount('account')
    signed = true
    await me.login()
    me.onHide()
    await vi.advanceTimersByTimeAsync(2000)
    await me.onShow()
    await vi.advanceTimersByTimeAsync(1)
    expect(me.data.signedToday).toBe(true)
    expect(calls('/points/balance')).toHaveLength(2)
    me.onUnload()
  } finally {
    vi.useRealTimers()
  }
})
it('兑换错误保留输入，未决同码共用键，成功后可再次提交', async () => {
  const a = await mount('account')
  await a.login()
  a.open()
  a.input(input('PANMI'))
  intercept = (o) => {
    fail(o, 'LIMIT_REACHED', 409)
    return true
  }
  await a.redeem()
  expect(a.data).toMatchObject({ code: 'PANMI', notice: 'LIMIT_REACHED', panel: true })
  intercept = () => false
  await a.redeem()
  a.open()
  a.input(input('PANMI'))
  await a.redeem()
  const keys = calls('/redeem').map((op) => op.header!['Idempotency-Key'])
  expect(keys[0]).toBeTruthy()
  expect(keys[0]).toBe(keys[1])
  expect(keys[2]).not.toBe(keys[1])
})
it('解锁断线先查授权、相同价格复用键、变价重新确认、丢失成功响应免费读详情', async () => {
  const d = await mount('detail')
  balance = 3
  host.login.mockImplementationOnce((o) => o.fail())
  await d.login()
  expect(d.data.notice).toContain('失败')
  await d.login()
  intercept = (o) => {
    if (!o.url.endsWith('/unlock')) return false
    o.fail()
    return true
  }
  await d.unlock()
  expect(d.data.notice).toContain('网络')
  cost = 0
  await d.unlock()
  expect(d.data.cost).toBe(0)
  intercept = (o) => {
    if (!o.url.endsWith('/unlock')) return false
    owned = true
    o.fail()
    return true
  }
  await d.unlock()
  const keys = calls('/unlock').map((o) => o.header!['Idempotency-Key'])
  expect(keys).toHaveLength(3)
  expect(keys[0]).toBe(keys[1])
  expect(keys[1]).not.toBe(keys[2])
  expect(d.data.link?.url).toBe('https://share.test')
  expect(d.data.notice).toBe('')
})
it('页面隐藏即放弃迟到授权和旧会话回调', async () => {
  const d = await mount('detail'),
    a = await mount('account')
  const early = d.login()
  d.onHide()
  await early
  expect(host.request).not.toHaveBeenCalled()
  const late = d.login()
  await vi.waitFor(() => expect(calls('/auth')).toHaveLength(1))
  await late
  const api = await import('../src/basic/api')
  const queue: Request[] = []
  intercept = (o) => {
    queue.push(o)
    return true
  }
  const previous = api.me()
  intercept = () => false
  await api.logout()
  ok(queue[0], {})
  await expect(previous).rejects.toThrow('失效')
  intercept = (o) => {
    queue.push(o)
    return true
  }
  const login = d.login()
  await vi.waitFor(() => expect(queue.length).toBe(2))
  d.onHide()
  ok(queue[1], { sessionToken: 'stale' })
  await login
  expect(api.active()).toBe(false)
  const aborted = d.login()
  await vi.waitFor(() => expect(queue.length).toBe(3))
  d.onHide()
  queue[2].fail()
  await aborted
  expect(d.data.notice).toBe('')
  intercept = () => false
  const first = a.login()
  a.onHide()
  await first
  await a.login()
  const account = a.onShow()
  a.onHide()
  await account
  expect(a.data.nickname).toBe('')
  intercept = (o) => {
    o.fail()
    return true
  }
  const failed = a.onShow()
  a.onHide()
  await failed
  const signin = a.sign()
  a.onHide()
  await signin
  expect(a.data.notice).toBe('')
  const read = d.onShow()
  d.onHide()
  await read
  expect(d.data.error).toBe('')
  intercept = () => false
  const again = d.onShow()
  d.onHide()
  await again
  expect(d.data.item).toBeNull()
  balance = 1
  await d.onShow()
  const charge = d.unlock()
  d.onUnload()
  await charge
  expect(d.data.item).toBeNull()
  intercept = (o) => {
    if (!o.url.endsWith('/detail')) return false
    queue.push(o)
    return true
  }
  const link = d.onShow()
  await vi.waitFor(() => expect(queue.length).toBe(4))
  d.onHide()
  ok(queue[3], { url: 'secret' })
  await link
  expect(d.data.link).toBeNull()
})
it('反馈地址严格按配置，失败重试，退出忽略回调', async () => {
  const p = await mount('about')
  expect(p.data.target).toBe('')
  config.site.feedbackTarget = 'mailto:hello@example.test'
  await p.retry()
  p.copy()
  expect(host.setClipboardData.mock.lastCall![0].data).toBe('hello@example.test')
  host.setClipboardData.mock.lastCall![0].fail()
  expect(host.showToast).toHaveBeenCalledWith({ title: '复制失败，请重试', icon: 'none' })
  config.site.feedbackTarget = 'https://example.test/help'
  await p.retry()
  expect(p.data.target).toBe(config.site.feedbackTarget)
  config.site.feedbackTarget = 'javascript:alert(1)'
  const late = p.retry()
  p.onUnload()
  await late
  expect(p.data.target).toContain('https')
  await p.retry()
  expect(p.data.target).toBe('')
  intercept = (o) => {
    o.fail()
    return true
  }
  const lost = p.retry()
  p.onUnload()
  await lost
  expect(p.data.error).toBe('')
  await p.retry()
  expect(p.data.error).toContain('网络')
  intercept = () => false
  config.site.siteName = ''
  const retry = p.retry()
  expect(p.data.error).toBe('')
  await retry
  expect(p.data.name).toBe('盘觅')
})

it('会话切换重新取得游标，切后台中断后可继续', async () => {
  const p = await mount('search'),
    a = await mount('account')
  await p.hot(tap('1'))
  p.onHide()
  await a.login()
  const check = p.onShow()
  p.onHide()
  await check
  expect(calls('/search?')).toHaveLength(1)
  let request: Request | undefined
  intercept = (o) => {
    if (!o.url.includes('/search?')) return false
    request = o
    return true
  }
  const late = p.onShow()
  await vi.waitFor(() => expect(request).toBeDefined())
  p.onHide()
  ok(request!, { items: [] })
  await late
  expect(p.data.rows).toHaveLength(20)
  intercept = () => false
  await p.retry()
  expect(calls('/search?').slice(-1)[0].header?.Authorization).toBeTruthy()
  await p.onReachBottom()
  expect(p.data.rows).toHaveLength(40)
})

it('长列表续页只传本页数据，跨页重叠原位更新，切词后重建索引', async () => {
  const p = await mount('search')
  await p.onShow()
  let n = 0
  intercept = (o) => {
    n++
    ok(o, {
      items: Array.from({ length: 20 }, (_, i) => row(19 * n + i)),
      nextCursor: 'page-' + n,
      partial: n === 1,
    })
    return true
  }
  await p.hot(tap('长列表'))
  for (let i = 0; i < 9; i++) await p.onReachBottom()
  const last = patches.mock.lastCall![0]
  expect(Object.keys(last).filter((key) => key.startsWith('rows['))).toHaveLength(20)
  expect(last).not.toHaveProperty('rows')
  expect(p.data.rows).toHaveLength(191)
  expect(p.data.rows[190].id).toBe('209')
  n = 9
  await p.hot(tap('新词'))
  expect(p.data.rows).toHaveLength(20)
  expect(p.data.rows[0].id).toBe('190')
})

it('取消退出、弹框失败和离开页面后的确认都不会注销', async () => {
  const page = await mount('account')
  await page.login()
  host.showModal
    .mockImplementationOnce((o) => o.success({ confirm: false }))
    .mockImplementationOnce((o) => o.fail())
  await page.logout()
  await page.logout()
  expect(page.data.logged).toBe(true)
  const pending = page.logout()
  page.onHide()
  await pending
  expect(calls('/auth/mini/session')).toHaveLength(1)
})

it('头像选取支持取消，保存时压缩并读取服务端资料，仅改昵称时不重传', async () => {
  const page = await mount('account')
  await page.login()
  const choose = () => page.chooseAvatar({ detail: { avatarUrl: 'wxfile://avatar' } })
  const save = (nickname = ' 小觅 ') => page.save({ detail: { value: { nickname } } })
  page.edit()
  choose()
  page.close()
  await save()
  expect(page.data.avatarPath).toBe('')
  expect(calls('/me/profile')).toHaveLength(0)
  page.edit()
  await save('  ')
  expect(page.data.notice).toContain('填写昵称')
  choose()
  readFile
    .mockImplementationOnce((o) => o.fail())
    .mockImplementationOnce((o) => o.success({ data: 'a'.repeat(90001) }))
  await save()
  expect(page.data.notice).toContain('读取失败')
  await save()
  expect(page.data.notice).toContain('过大')
  intercept = (o) => {
    if (o.url.endsWith('/me/profile')) ok(o, { ok: true })
    else if (o.url.endsWith('/me')) ok(o, { nickname: '小觅', avatar: 'data:image/jpeg;base64,AAAA' })
    else return false
    return true
  }
  const pending = save()
  page.close()
  expect(page.data.editing).toBe(true)
  await save()
  await pending
  expect(calls('/me/profile')).toHaveLength(1)
  expect(calls('/me/profile')[0]).toMatchObject({
    method: 'PUT',
    data: { nickname: '小觅', avatarBase64: 'AAAA' },
  })
  expect(page.data).toMatchObject({
    editing: false,
    nickname: '小觅',
    avatar: 'data:image/jpeg;base64,AAAA',
  })
  page.edit()
  await save('新昵称')
  expect(calls('/me/profile')[1].data).toEqual({ nickname: '新昵称' })
})

it('关闭页面丢弃头像处理和保存回调，会话失效清空资料', async () => {
  const page = await mount('account')
  await page.login()
  const save = () => page.save({ detail: { value: { nickname: '读者' } } })
  page.edit()
  page.chooseAvatar({ detail: { avatarUrl: 'local' } })
  const image = save()
  page.onHide()
  await image
  expect(calls('/me/profile')).toHaveLength(0)
  for (const status of [200, 503, 401]) {
    await page.onShow()
    page.edit()
    intercept = (o) => {
      if (!o.url.endsWith('/me/profile')) return false
      if (status === 200) ok(o, {})
      else fail(o, '失败', status)
      return true
    }
    const pending = save()
    if (status !== 401) page.onHide()
    await pending
    expect(page.data.nickname).toBe('')
  }
  expect(page.data.notice).toBe('失败')
})

it('动态密钥仅前台刷新，复制后切回重新核对，使用后停止且可再取', async () => {
  vi.useFakeTimers()
  try {
    const me = await mount('account')
    await me.login()
    await me.dynamicKey()
    expect(host.navigateTo).toHaveBeenCalledWith({
      url: '/basic/dynamic/index',
      fail: expect.any(Function),
    })
    let count = 0,
      active = true
    intercept = (op) => {
      if (!op.url.includes('/dynamic-key')) return false
      expect(op.header?.Authorization).toBe('Bearer secret')
      if (op.url.endsWith('/status')) ok(op, { active })
      else ok(op, { code: ++count === 1 ? 'ANBKY2' : 'ANBKY3', ticket: 'id', expiresIn: 60 })
      return true
    }
    const page = await mount('dynamic')
    const first = page.onShow()
    expect(page.data).toMatchObject({ loading: true, renewing: false, digits: [] })
    await first
    expect(page.data.seconds).toBe(60)
    await page.copyKey()
    expect(host.setClipboardData).toHaveBeenCalledWith(expect.objectContaining({ data: 'ANBKY2' }))
    patches.mockClear()
    await vi.advanceTimersByTimeAsync(59000)
    expect(calls('/dynamic-key/status')).toHaveLength(5)
    expect(patches).toHaveBeenCalledTimes(59)
    expect(patches).toHaveBeenLastCalledWith({ seconds: 1 })
    await vi.advanceTimersByTimeAsync(1000)
    expect(patches).toHaveBeenCalledWith(
      expect.objectContaining({ loading: true, renewing: true, digits: [] }),
    )
    expect(page.data.digits.join('')).toBe('ANBKY3')
    await page.onHide()
    expect(page.data.digits).toEqual([])
    expect(vi.getTimerCount()).toBe(0)
    await page.onShow()
    expect(count).toBe(2)
    active = false
    await vi.advanceTimersByTimeAsync(10000)
    expect(page.data.retry).toBe(true)
    expect(page.data.digits).toEqual([])
    await page.copyKey()
    expect(host.setClipboardData).toHaveBeenCalledTimes(1)
    await page.retry()
    expect(count).toBe(3)
    await page.onUnload()
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})
it('密钥页未登录、管理员拒绝以及切后台后的迟到响应不会暴露密钥', async () => {
  const page = await mount('dynamic')
  await page.onShow()
  expect(page.data.note).toContain('登录')
  const me = await mount('account')
  await me.login()
  intercept = (op) => {
    fail(op, 'FORBIDDEN', 403)
    return true
  }
  await page.onShow()
  expect(page.data.retry).toBe(false)
  let pending!: Request
  intercept = (op) => {
    pending = op
    return true
  }
  const next = page.onShow()
  await page.onHide()
  ok(pending, { code: 'TEST22', ticket: 'id', expiresIn: 60 })
  await next
  expect(page.data.digits).toEqual([])
})

it('切回小程序核对期间跨过到期点，只发一次新码并恢复倒计时', async () => {
  vi.useFakeTimers()
  try {
    const me = await mount('account')
    await me.login()
    let pending!: Request
    let count = 0
    intercept = (op) => {
      if (op.url.endsWith('/status')) pending = op
      else ok(op, { code: ++count === 1 ? 'TEST22' : 'TEST33', ticket: 'id', expiresIn: 60 })
      return true
    }
    const page = await mount('dynamic')
    await page.onShow()
    await page.onHide()
    await vi.advanceTimersByTimeAsync(59900)
    const resume = page.onShow()
    await vi.advanceTimersByTimeAsync(300)
    ok(pending, { active: true })
    await resume
    expect(count).toBe(2)
    expect(page.data.loading).toBe(false)
    expect(page.data.digits.join('')).toBe('TEST33')
    await vi.advanceTimersByTimeAsync(1000)
    expect(page.data.seconds).toBe(59)
    await page.onUnload()
  } finally {
    vi.useRealTimers()
  }
})

it('管理员不提供密钥入口，点击也不会跳转', async () => {
  intercept = (op) => {
    if (!op.url.endsWith('/me')) return false
    ok(op, { nickname: '站长', role: 'admin' })
    return true
  }
  const page = await mount('account')
  await page.login()
  expect(page.data.logged).toBe(true)
  expect(page.data.allowKey).toBe(false)
  await page.dynamicKey()
  expect(host.navigateTo).not.toHaveBeenCalled()
})

it('发码途中快速切后台再返回，避免重复签发，旧页面不再更新', async () => {
  const me = await mount('account')
  await me.login()
  let pending!: Request
  intercept = (op) => {
    pending = op
    return true
  }
  const page = await mount('dynamic')
  const first = page.onShow()
  await page.onHide()
  const second = page.onShow()
  expect(calls('/dynamic-key')).toHaveLength(1)
  ok(pending, { code: 'TEST22', ticket: 'ticket', expiresIn: 60 })
  await Promise.all([first, second])
  expect(page.data.digits.join('')).toBe('TEST22')
  expect(page.data.loading).toBe(false)
  await page.onUnload()
})

it('后台和前台的状态请求交错时只处理当前结果，网络故障可以重试', async () => {
  vi.useFakeTimers()
  try {
    const me = await mount('account')
    await me.login()
    const page = await mount('dynamic')
    const requests: Request[] = []
    intercept = (op) => {
      if (op.url.endsWith('/status')) requests.push(op)
      else ok(op, { code: 'TEST22', ticket: 'id', expiresIn: 60 })
      return true
    }
    await page.onShow()
    await vi.advanceTimersByTimeAsync(10000)
    await page.onHide()
    const check = page.onShow()
    await page.onHide()
    ok(requests[0], { active: true })
    ok(requests[1], { active: true })
    await check
    expect(page.data.digits).toEqual([])
    const back = page.onShow()
    ok(requests[2], { active: false })
    await back
    expect(page.data.note).toContain('已使用')
    await page.retry()
    await vi.advanceTimersByTimeAsync(10000)
    await page.onHide()
    fail(requests[3], '旧请求', 500)
    await vi.advanceTimersByTimeAsync(0)
    expect(page.data.note).toBe('')
    const next = page.onShow()
    ok(requests[4], { active: true })
    await next
    await vi.advanceTimersByTimeAsync(10000)
    fail(requests[5], '服务繁忙', 503)
    await vi.advanceTimersByTimeAsync(0)
    expect(page.data.note).toContain('服务繁忙')
    expect(page.data.retry).toBe(true)
    await page.retry()
    expect(page.data.digits.join('')).toBe('TEST22')
    await page.onUnload()
  } finally {
    vi.useRealTimers()
  }
})

it('切换身份时丢弃旧签发结果，倒计时也不能恢复旧身份的密钥', async () => {
  vi.useFakeTimers()
  const timers = vi.spyOn(globalThis, 'setInterval')
  try {
    const me = await mount('account')
    await me.login()
    const api = await import('../src/basic/api')
    const page = await mount('dynamic')
    const pending: Request[] = []
    intercept = (op) => {
      if (!op.url.endsWith('/dynamic-key')) return false
      pending.push(op)
      return true
    }
    const first = page.onShow()
    await page.retry()
    expect(pending).toHaveLength(1)
    await page.onHide()
    await api.signIn(() => true)
    const second = page.onShow()
    expect(pending).toHaveLength(2)
    fail(pending[0], '旧签发', 500)
    await first
    expect(page.data.note).toBe('')
    ok(pending[1], { code: 'TEST33', ticket: 'id', expiresIn: 60 })
    await second
    const tick = timers.mock.lastCall![0] as () => void
    await api.logout()
    await vi.advanceTimersByTimeAsync(1000)
    expect(page.data.note).toContain('重新登录')
    expect(page.data.digits).toEqual([])
    await page.onHide()
    tick()
    expect(page.data.note).toBe('')
    await page.onUnload()
  } finally {
    timers.mockRestore()
    vi.useRealTimers()
  }
})

it('签发返回时已过期或身份已变化，不显示也不允许复制', async () => {
  const me = await mount('account')
  await me.login()
  const api = await import('../src/basic/api')
  const issue = vi.spyOn(api, 'newDynamicKey')
  try {
    const page = await mount('dynamic')
    issue.mockResolvedValueOnce({ code: 'TEST22', ticket: 'id', expiresIn: 0 })
    await page.onShow()
    expect(page.data.note).toContain('已过期')
    issue.mockImplementationOnce(async () => {
      await api.logout()
      return { code: 'TEST22', ticket: 'id', expiresIn: 60 }
    })
    await page.retry()
    expect(page.data.note).toContain('重新登录')
    await page.copyKey()
    expect(host.setClipboardData).not.toHaveBeenCalled()
    await page.onUnload()
  } finally {
    issue.mockRestore()
  }
})

it('小程序首页热词异常或为空时使用配置推荐，已登录时不额外请求带头像的资料', async () => {
  const account = await mount('account')
  await account.login()
  const count = calls('/me').length
  for (const empty of [false, true]) {
    const page = await mount('search')
    intercept = (op) => {
      if (!op.url.endsWith('/hot-keywords')) return false
      if (empty) ok(op, { items: [] })
      else fail(op, 'BUSY', 503)
      return true
    }
    await page.onShow()
    expect(page.data.hot).toEqual(['默认推荐'])
    expect(page.data.drives).toHaveLength(1)
    expect(page.data.error).toBe('')
    expect(calls('/me')).toHaveLength(count)
  }
})

it('预览连接失效时显示网关返回的提示', async () => {
  vi.doMock('../src/config', () => ({ apiBase: base, local: null, preview: { pair: 'preview' } }))
  const me = await mount('account')
  await me.login()
  intercept = (op) => {
    op.success({
      statusCode: 403,
      data: { code: 'PREVIEW_EXPIRED', message: '预览连接已失效，请重新打开最新预览' },
    })
    return true
  }
  const page = await mount('dynamic')
  await page.onShow()
  expect(page.data.note).toBe('预览连接已失效，请重新打开最新预览')
  expect(page.data.retry).toBe(false)
})

it('换号恢复不额外取头像，会话复核断网后重试不会误加载下一页', async () => {
  const page = await mount('search')
  await page.onShow()
  await page.hot(tap('资料'))
  page.onHide()
  const me = await mount('account')
  await me.login()
  await page.onShow()
  expect(calls('/me')).toHaveLength(1)
  expect(calls('/search?')).toHaveLength(2)
  page.onHide()
  host.request.mockImplementationOnce((op) => {
    op.fail()
    return { abort: vi.fn() }
  })
  await page.onShow()
  expect(page.data.error).toContain('网络')
  await page.retry()
  expect(calls('/me?avatar=0')).toHaveLength(2)
  expect(calls('/search?')).toHaveLength(2)
  expect(page.data).toMatchObject({ error: '', more: true })
  await page.onReachBottom()
  expect(page.data.rows).toHaveLength(40)
})

it('复用小程序搜索列表时离开页面，迟到的会话查询不会触发刷新', async () => {
  const me = await mount('account')
  await me.login()
  const page = await mount('search')
  await page.onShow()
  await page.hot(tap('星空'))
  await page.onHide()
  const pending = page.onShow()
  await page.onHide()
  await pending
  expect(calls('/search?')).toHaveLength(1)
})

it('积分操作只刷新余额，刷新故障不丢成功提示或自动重复兑换', async () => {
  const me = await mount('account')
  await me.login()
  patches.mockClear()
  await me.sign()
  expect(host.showToast).toHaveBeenCalledExactlyOnceWith({ title: '签到成功', icon: 'none' })
  expect(patches.mock.calls.some(([patch]) => patch.notice)).toBe(false)
  expect(me.data.signedToday).toBe(true)
  expect(calls('/me')).toHaveLength(1)
  expect(calls('/config/public')).toHaveLength(1)
  me.open()
  me.input(input('DEMO'))
  intercept = (op) => {
    if (!op.url.endsWith('/points/balance')) return false
    fail(op, '余额查询失败', 503)
    return true
  }
  await me.redeem()
  expect(me.data.panel).toBe(false)
  expect(me.data.notice).toContain('兑换成功')
  expect(me.data.error).toBe('余额查询失败')
  intercept = () => false
  await me.retry()
  expect(me.data.balance).toBe(3)
  expect(calls('/points/redeem')).toHaveLength(1)
})

it('积分写入后离开页面，迟到的余额和错误都不能恢复旧页面', async () => {
  const me = await mount('account')
  await me.login()
  for (const success of [true, false]) {
    let pending!: Request
    intercept = (op) => {
      if (!op.url.endsWith('/points/balance')) return false
      pending = op
      return true
    }
    me.open()
    me.input(input('PANMI'))
    const submit = me.redeem()
    await vi.waitFor(() => expect(pending).toBeDefined())
    me.onHide()
    if (success) ok(pending, { balance: 10, signedToday: true })
    else pending.fail()
    await submit
    expect(me.data.nickname).toBe('')
    expect(me.data.error).toBe('')
    expect(me.data.balance).toBe(0)
    intercept = () => false
    await me.onShow()
  }
})

it('首页切回复用配置和热词，过期后静默请求，断网仍能搜索', async () => {
  const page = await mount('search')
  const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
  try {
    await page.onShow()
    expect(page.data.homeReady).toBe(true)
    page.onHide()
    patches.mockClear()
    await page.onShow()
    expect(calls('/config/public')).toHaveLength(1)
    expect(calls('/hot-keywords')).toHaveLength(1)
    expect(patches).not.toHaveBeenCalled()
    now.mockReturnValue(62000)
    intercept = (op) => {
      op.fail()
      return true
    }
    await page.onShow()
    expect(calls('/config/public')).toHaveLength(2)
    expect(page.data).toMatchObject({ loading: '', error: '', hot: ['星空'] })
    intercept = () => false
    await page.hot(tap('星空'))
    expect(page.data.rows).toHaveLength(20)
  } finally {
    now.mockRestore()
  }
})

it('搜索框可先于热词使用，迟到的热词不能覆盖查询', async () => {
  const page = await mount('search')
  let hot!: Request
  intercept = (op) => {
    if (!op.url.endsWith('/hot-keywords')) return false
    hot = op
    return true
  }
  const home = page.onShow()
  await vi.waitFor(() => expect(page.data.homeReady).toBe(true))
  const search = page.hot(tap('星空'))
  expect(page.data.loading).toBe('search')
  await search
  ok(hot, { items: ['迟到'] })
  await home
  expect(page.data).toMatchObject({ hot: [], query: '星空', loading: '' })
})

it('只有触底续页显示底部加载，离开时丢弃未完成续页，切回只复核会话', async () => {
  const me = await mount('account')
  await me.login()
  const page = await mount('search')
  await page.onShow()
  await page.hot(tap('星空'))
  page.open()
  await page.onReachBottom()
  expect(calls('/search?')).toHaveLength(1)
  page.close()
  const next = page.onReachBottom()
  expect(page.data.loading).toBe('more')
  page.onHide()
  await next
  expect(page.data.loading).toBe('')
  patches.mockClear()
  const back = page.onShow()
  expect(page.data.loading).toBe('')
  await back
  expect(patches).not.toHaveBeenCalled()
  expect(page.data.rows).toHaveLength(20)
  await page.onReachBottom()
  expect(page.data.rows).toHaveLength(40)
  page.open()
  page.onHide()
  expect(page.data.panel).toBe(false)
  intercept = (op) => {
    op.fail()
    return true
  }
  await page.onShow()
  expect(page.data.error).toContain('网络')
  expect(page.data.rows).toHaveLength(40)
})

it('空结果切回不重复搜索，相同筛选组合只收起面板，不跳回顶部', async () => {
  const page = await mount('search')
  await page.onShow()
  intercept = (op) => {
    ok(op, { items: [] })
    return true
  }
  await page.hot(tap('无结果'))
  page.open()
  page.choose(tap('a', 'types'))
  page.choose(tap('b', 'types'))
  await page.apply()
  page.onHide()
  await page.onShow()
  page.open()
  page.choose(tap('a', 'types'))
  page.choose(tap('a', 'types'))
  await page.apply()
  expect(page.data).toMatchObject({ panel: false, loading: '', rows: [] })
  expect(calls('/search?')).toHaveLength(2)
  expect(host.pageScrollTo).toHaveBeenCalledTimes(2)
})

it('个人页读取时不展示游客资料，解锁复核保留资源卡片', async () => {
  const me = await mount('account')
  await me.login()
  me.onHide()
  host.onAppHide.mock.lastCall![0]()
  const read = me.onShow()
  expect(me.data.ready).toBe(false)
  await read
  expect(me.data).toMatchObject({ ready: true, logged: true })
  const sign = me.sign()
  expect(me.data.signing).toBe(true)
  await sign
  expect(me.data.signing).toBe(false)
  const detail = await mount('detail')
  await detail.onShow()
  patches.mockClear()
  await detail.unlock()
  expect(patches.mock.calls.every(([patch]) => !('item' in patch) || patch.item?.id === '25')).toBe(true)
  expect(detail.data.item?.id).toBe('25')
  expect(detail.data.link).not.toBeNull()
})

it('动态密钥、关于和扫码确认返回我的，保留原视图且不重复请求', async () => {
  const me = await mount('account')
  await me.login()
  await me.sign()
  const before = structuredClone(me.data)
  patches.mockClear()
  host.request.mockClear()
  for (const open of ['dynamicKey', 'about', 'scan'] as const) {
    await me[open]()
    if (open === 'scan') {
      me.onHide()
      const path = 'pages/scan/index?scene=' + 'c'.repeat(32)
      host.scanCode.mock.lastCall![0].success({ path })
      expect(host.navigateTo).toHaveBeenCalledTimes(2)
      await me.onShow()
      expect(host.navigateTo.mock.lastCall![0].url).toBe('/' + path)
    }
    me.onHide()
    expect(me.data).toEqual(before)
    await me.onShow()
    expect(me.data).toEqual(before)
  }
  expect(patches).not.toHaveBeenCalled()
  expect(host.request).not.toHaveBeenCalled()
})

it('扫码相机触发应用隐藏时，取消和确认返回均不清空我的或重拉资料', async () => {
  const me = await mount('account')
  await me.login()
  const hideApp = host.onAppHide.mock.lastCall![0]
  const before = structuredClone(me.data)
  patches.mockClear()
  host.request.mockClear()
  me.scan()
  hideApp()
  me.onHide()
  expect(me.data).toEqual(before)
  host.scanCode.mock.lastCall![0].fail({ errMsg: 'scanCode:fail cancel' })
  await me.onShow()
  expect(host.showToast).not.toHaveBeenCalled()
  expect(host.navigateTo).not.toHaveBeenCalled()

  me.scan()
  me.onHide()
  hideApp()
  await me.onShow()
  const path = 'pages/scan/index?scene=' + 'd'.repeat(32)
  host.scanCode.mock.lastCall![0].success({ path })
  expect(host.navigateTo.mock.lastCall![0].url).toBe('/' + path)
  me.onHide()
  await me.onShow()
  expect(me.data).toEqual(before)
  expect(patches).not.toHaveBeenCalled()
  expect(host.request).not.toHaveBeenCalled()
  hideApp()
  expect(me.data.nickname).toBe('')
})

it('扫码防重复打开，失败后能重试，卸载后忽略迟到结果', async () => {
  const me = await mount('account')
  await me.login()
  me.scan()
  me.scan()
  expect(host.scanCode).toHaveBeenCalledTimes(1)
  host.scanCode.mock.lastCall![0].fail({ errMsg: 'scanCode:fail permission denied' })
  expect(host.showToast).toHaveBeenCalledTimes(1)
  me.scan()
  expect(host.scanCode).toHaveBeenCalledTimes(2)
  me.onUnload()
  host.scanCode.mock.lastCall![0].success({ path: 'pages/scan/index?scene=' + 'f'.repeat(32) })
  expect(host.navigateTo).not.toHaveBeenCalled()
})

it('我的与搜索之间切换复用视图，退到后台和卸载时清除私人资料', async () => {
  const me = await mount('account')
  await me.login()
  patches.mockClear()
  host.request.mockClear()
  me.onHide()
  await me.onShow()
  expect(patches).not.toHaveBeenCalled()
  expect(host.request).not.toHaveBeenCalled()
  me.about()
  host.navigateTo.mock.lastCall![0].fail()
  expect(host.showToast).toHaveBeenCalled()
  host.onAppHide.mock.lastCall![0]()
  me.onHide()
  expect(me.data.nickname).toBe('')
  me.onUnload()
  expect(host.offAppHide).toHaveBeenCalledWith(host.onAppHide.mock.lastCall![0])
})

it('详情解锁后返回我的原位复核余额，不复用旧积分或已消费的返回入口', async () => {
  const me = await mount('account')
  balance = 5
  await me.login()
  me.onHide()
  const detail = await mount('detail')
  await detail.onShow()
  detail.credits()
  await me.onShow()
  expect(me.data.resume).toBe('25')
  me.resume()
  me.onHide()
  await detail.unlock()
  const back = me.onShow()
  expect(me.data.ready).toBe(true)
  await back
  expect(me.data).toMatchObject({ balance: 4, resume: '' })
})

it('子页面会话失效时立即清除用户信息，卸载后不再更新', async () => {
  const me = await mount('account')
  await me.login()
  me.dynamicKey()
  me.onHide()
  const api = await import('../src/basic/api')
  intercept = (op) => {
    fail(op, 'LOGIN_REQUIRED', 401)
    return true
  }
  await expect(api.newDynamicKey()).rejects.toThrow()
  expect(me.data).toMatchObject({ nickname: '', logged: false, balance: 0 })
  await me.onShow()
  expect(me.data).toMatchObject({ ready: true, logged: false })
  me.about()
  me.onHide()
  patches.mockClear()
  await me.onShow()
  expect(patches).not.toHaveBeenCalled()
  intercept = () => false
  await me.login()
  me.about()
  me.onHide()
  me.onUnload()
  patches.mockClear()
  await api.logout()
  expect(patches).not.toHaveBeenCalled()
})

it('停留较久后原位更新积分，断网保留原资料，过期请求不能覆盖正在编辑的表单', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000)
  try {
    const me = await mount('account')
    await me.login()
    const back = () => {
      me.about()
      me.onHide()
      return me.onShow()
    }
    clock.mockReturnValue(62000)
    balance = 10
    patches.mockClear()
    const update = back()
    expect(me.data).toMatchObject({ ready: true, busy: false, nickname: '读者', balance: 0 })
    await update
    expect(me.data.balance).toBe(10)
    expect(patches).toHaveBeenCalledExactlyOnceWith({ balance: 10 })
    clock.mockReturnValue(125000)
    patches.mockClear()
    await back()
    expect(patches).not.toHaveBeenCalled()
    clock.mockReturnValue(190000)
    intercept = (op) => {
      op.fail()
      return true
    }
    await back()
    expect(me.data).toMatchObject({ ready: true, nickname: '读者', balance: 10, error: '' })
    expect(me.data.notice).toContain('同步失败')
    intercept = () => false
    const pending = back()
    me.edit()
    await pending
    expect(me.data.editing).toBe(true)
    me.close()
    const login = me.login()
    me.edit()
    me.open()
    expect(me.data).toMatchObject({ editing: false, panel: false })
    await login
  } finally {
    clock.mockRestore()
  }
})

it('静默刷新时开始编辑，网络错误不打断编辑，登录失效仍清空资料', async () => {
  const me = await mount('account')
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000)
  try {
    await me.login()
    clock.mockReturnValue(62000)
    for (const status of [503, 401]) {
      intercept = (op) => {
        if (!op.url.endsWith('/me')) return false
        fail(op, 'ERROR', status)
        return true
      }
      me.about()
      me.onHide()
      const back = me.onShow()
      me.edit()
      await back
      if (status === 503) {
        expect(me.data).toMatchObject({ editing: true, nickname: '读者' })
        me.close()
      } else {
        expect(me.data).toMatchObject({
          ready: true,
          logged: false,
          editing: false,
          nickname: '',
          avatar: '',
        })
        expect(me.data.notice).toContain('重新登录')
      }
    }
  } finally {
    clock.mockRestore()
  }
})

it('详情复用本人余额，复看和免费解锁也不请求积分接口', async () => {
  const me = await mount('account')
  await me.login()
  const before = calls('/points/balance').length
  balance = 6
  const detail = await mount('detail')
  await detail.onShow()
  expect(detail.data.balance).toBe(6)
  owned = true
  await detail.onShow()
  expect(detail.data.link).not.toBeNull()
  owned = false
  cost = 0
  await detail.onShow()
  expect(detail.data).toMatchObject({ cost: 0, logged: true, error: '' })
  expect(calls('/points/balance')).toHaveLength(before)
  cost = 2
  await detail.onShow()
  expect(calls('/points/balance')).toHaveLength(before)
  expect(detail.data.balance).toBe(6)
})

it('详情恢复期间保留公开标题，重新核对前不展示授权、余额和分享链接', async () => {
  const me = await mount('account')
  await me.login()
  owned = true
  balance = 8
  const detail = await mount('detail')
  await detail.onShow()
  expect(detail.data.link).not.toBeNull()
  const title = detail.data.item!.title
  detail.onHide()
  expect(detail.data).toMatchObject({
    item: null,
    preview: { title, isUnlocked: false },
    logged: false,
    balance: 0,
    link: null,
  })
  owned = false
  const back = detail.onShow()
  expect(detail.data).toMatchObject({ verifying: true, item: null, preview: { title }, link: null })
  await back
  expect(detail.data).toMatchObject({ verifying: false, balance: 8, link: null })
})

it('小程序的口令和单独链接均自动补码，保留查询参数和片段', async () => {
  owned = true
  const url = 'https://pan.quark.cn/s/example?x=%2F#file'
  intercept = (op) => {
    if (op.url.endsWith('/resource/25'))
      ok(op, { ...row(25), type: 'quark', cost, balance, isUnlocked: true })
    else if (op.url.endsWith('/detail')) ok(op, { url: ' ' + url + ' ', extractionCode: 'Ab12' })
    else return false
    return true
  }
  const d = await mount('detail')
  await d.login()
  d.copy()
  const share = host.setClipboardData.mock.lastCall![0]
  expect(d.data.pasteHint).toBe('打开夸克 App 粘贴。')
  expect(share.data).toContain('夸克网盘给你分享了「星空25」')
  const filled = url.replace('#file', '&pwd=Ab12#file')
  expect(share.data).toContain('\n链接：' + filled)
  patches.mockClear()
  d.copyUrl()
  const plain = host.setClipboardData.mock.lastCall![0]
  plain.success!()
  share.fail()
  expect(d.data.copyStatus).toBe('plain')
  expect(d.data.manual).toBe('')
  expect(plain.data).toBe(filled)
  expect(patches).toHaveBeenCalledExactlyOnceWith({ copyStatus: 'plain' })
  d.copyUrl()
  expect(patches).toHaveBeenLastCalledWith({ copyStatus: '' })
  host.setClipboardData.mock.lastCall![0].success!()
  expect(patches).toHaveBeenLastCalledWith({ copyStatus: 'plain' })
  d.copyCode()
  expect(d.data.copyStatus).toBe('')
  expect(host.setClipboardData.mock.lastCall![0].data).toBe('Ab12')
  host.setClipboardData.mock.lastCall![0].success!()
  expect(patches).toHaveBeenLastCalledWith({ copyStatus: 'code' })
})

it('重新复制立即撤下手动内容，迟到的回调不会覆盖当前操作', async () => {
  owned = true
  const d = await mount('detail')
  await d.login()
  d.copy()
  const share = host.setClipboardData.mock.lastCall![0]
  share.fail()
  expect(d.data.manual).toBe(share.data)
  patches.mockClear()
  d.copyUrl()
  const plain = host.setClipboardData.mock.lastCall![0]
  expect(patches).toHaveBeenCalledExactlyOnceWith({ manual: '' })
  expect(d.data).toMatchObject({ manual: '', copyStatus: '' })
  d.copyCode()
  plain.fail()
  expect(d.data).toMatchObject({ manual: '', copyStatus: '' })
  host.setClipboardData.mock.lastCall![0].success!()
  expect(d.data.copyStatus).toBe('code')
  d.onHide()
  expect(d.data).toMatchObject({ manual: '', copyStatus: '', link: null })
  patches.mockClear()
  d.onUnload()
  expect(patches).not.toHaveBeenCalled()
})

it.each([
  ['aliyun', 'https://www.aliyundrive.com/s/demo', '?pwd=Ab12', '?pwd=Ab12', 'Ab12'],
  ['aliyun', 'https://alipan.com/s/demo', '?pwd=Ab12', '?pwd=Ab12', 'Ab12', 'no-api'],
  ['aliyun', 'https://alipan.com/s/demo', '', '', 'B234'],
  ['uc', 'https://drive.uc.cn/s/a', '?code=Q1w2', '?code=Q1w2', 'Q1w2'],
  ['uc', 'https://drive.uc.cn/s/a', '?%63ode=Q1w2', '?%63ode=Q1w2', 'Q1w2', 'no-api'],
  ['uc', 'https://drive.uc.cn/s/a', '', '?pwd=B234', 'B234'],
  ['baidu', 'http://pan.baidu.com/s/demo', '?pwd=A123', '?pwd=A123', 'A123'],
  ['baidu', 'https://pan.baidu.com:443/s/demo', '?pwd=A123', '?pwd=A123', 'A123'],
  ['baidu', 'http://pan.baidu.com/s/demo', '?pwd=', '?pwd=', 'B234'],
  ['115', 'https://115.com/s/demo', '?password=A123', '?password=A123', 'A123'],
  [
    '115',
    'https://115.com/s/demo',
    '?password=&from=a%2Fb#doc',
    '?password=B234&from=a%2Fb#doc',
    'B234',
  ],
  ['115', 'https://115.com/s/demo', '?from=abc?#doc', '?from=abc?&password=B234#doc', 'B234'],
  ['quark', 'https://pan.quark.cn/g/demo', '?%70wd=#doc', '?%70wd=B234#doc', 'B234'],
  ['123', 'https://123912.com/s/demo.html', '?%70wd=A123', '?%70wd=A123', 'A123'],
])(
  '小程序解锁与复看时口令、链接、访问码一致 %s %s%s',
  async (type, base, suffix, expected, code, mode?: string) => {
    balance = 5
    const link = { url: base + suffix, extractionCode: mode === 'no-api' ? undefined : 'B234' }
    intercept = (op) => {
      if (op.url.endsWith('/resource/25')) ok(op, { ...row(25), type, cost, balance, isUnlocked: owned })
      else if (op.url.endsWith('/unlock')) {
        owned = true
        ok(op, { ...link, balance: 4, charged: 1 })
      } else if (op.url.endsWith('/detail')) ok(op, link)
      else return false
      return true
    }
    const d = await mount('detail')
    await d.login()
    await d.unlock()
    function checkCopies() {
      expect(d.data.link).toEqual({ url: base + expected, extractionCode: code })
      d.copy()
      expect(host.setClipboardData.mock.lastCall![0].data).toContain(
        base + expected + (type === '115' ? '\n访问码：' : '\n提取码：') + code,
      )
      d.copyUrl()
      expect(host.setClipboardData.mock.lastCall![0].data).toBe(base + expected)
      d.copyCode()
      expect(host.setClipboardData.mock.lastCall![0].data).toBe(code)
    }
    checkCopies()
    d.onHide()
    await d.onShow()
    checkCopies()
    expect(calls('/unlock')).toHaveLength(1)
  },
)

it.each([true, false])('单盘首条晚到或全部下架时自动用原游标补位，空首屏 %s', async (empty) => {
  vi.useFakeTimers()
  try {
    const page = await mount('search')
    await page.onShow()
    const base = { snapshot: 'task', running: true, total: 1, typeCounts: { a: 1 } }
    intercept = (o) => {
      if (o.url.includes('poll=1')) ok(o, { ...base, items: [], removed: empty ? [] : ['2'] })
      else if (o.url.includes('cursor=more'))
        ok(o, { ...base, items: [row(3)], nextCursor: 'next', removed: empty ? [] : ['2'] })
      else ok(o, { ...base, items: empty ? [] : [row(2)], total: empty ? 0 : 1, nextCursor: 'more' })
      return true
    }
    await page.hot(tap('课程'))
    await vi.advanceTimersByTimeAsync(2500)
    expect(page.data.rows.map((r) => r.id)).toEqual(['3'])
    expect(page.data.running).toBe(true)
    expect(calls('/search?')[2].url).toContain('cursor=more')
    await vi.advanceTimersByTimeAsync(2500)
    expect(calls('/search?')).toHaveLength(4)
    page.onUnload()
  } finally {
    vi.useRealTimers()
  }
})
it.each(['complete', 'replace', 'more', 'unknown', 'session'])(
  '补齐后只清理已恢复的续页错误 %s',
  async (kind) => {
    vi.useFakeTimers()
    try {
      if (kind === 'session') await (await mount('account')).login()
      const page = await mount('search')
      await page.onShow()
      let attempts = 0
      const live = { snapshot: 'task', running: true, total: 1, typeCounts: { a: 1 } }
      intercept = (op) => {
        if (op.url.includes('/me?avatar=0')) op.fail?.()
        else if (op.url.includes('poll=1'))
          ok(op, {
            ...live,
            running: false,
            items: kind === 'replace' ? [row(2)] : [row(1)],
            total: kind === 'more' ? 2 : kind === 'unknown' ? undefined : 1,
            removed: kind === 'replace' ? ['1'] : [],
          })
        else if (op.url.includes('cursor=more')) {
          if (++attempts === 1) op.fail?.()
          else ok(op, { items: [row(2)], running: false, total: 2, typeCounts: { a: 2 } })
        } else ok(op, { ...live, items: [row(1)], nextCursor: 'more' })
        return true
      }
      await page.hot(tap('课程'))
      if (kind === 'session') {
        page.onHide()
        await page.onShow()
      } else await page.onReachBottom()
      expect(page.data.error).toContain('网络')
      await vi.advanceTimersByTimeAsync(2500)
      const retry = kind === 'more' || kind === 'unknown'
      expect(page.data.running).toBe(false)
      expect(page.data.more).toBe(retry)
      expect(!!page.data.error).toBe(retry || kind === 'session')
      expect(page.data.rows.map((r) => r.id)).toEqual([kind === 'replace' ? '2' : '1'])
      if (retry) {
        await page.retry()
        expect(attempts).toBe(2)
        expect(page.data.rows.map((r) => r.id)).toEqual(['1', '2'])
      }
      page.onUnload()
    } finally {
      vi.useRealTimers()
    }
  },
)
it('累计下架列表与当前页无交集时深度翻页仍然只传新增行', async () => {
  const page = await mount('search')
  await page.onShow()
  let n = 0
  intercept = (o) => {
    const items = Array.from({ length: 20 }, () => row(++n))
    ok(o, {
      snapshot: 's',
      items,
      nextCursor: 'c' + n,
      total: 500,
      typeCounts: { a: 500 },
      removed: ['9999'],
    })
    return true
  }
  await page.hot(tap('课程'))
  for (let i = 0; i < 20; i++) await page.onReachBottom()
  expect(page.data.rows).toHaveLength(420)
  const patch = patches.mock.lastCall![0]
  expect(patch).not.toHaveProperty('rows')
  expect(Object.keys(patch).filter((k) => k.startsWith('rows['))).toHaveLength(20)
  page.onUnload()
})
it.each([true, false])('翻页先收到终态，同步总数和分类，屏蔽首条 %s', async (hide) => {
  vi.useFakeTimers()
  try {
    const page = await mount('search')
    await page.onShow()
    let calls = 0
    const total = hide ? 23 : 24
    intercept = (o) => {
      ++calls
      ok(
        o,
        calls === 1
          ? {
              snapshot: 'task',
              running: true,
              items: [row(1), row(2), row(3), row(4)],
              nextCursor: 'more',
              total: 4,
              typeCounts: { a: 4 },
            }
          : {
              snapshot: 'task',
              running: false,
              items: Array.from({ length: 20 }, (_, i) => row(i + 5)),
              removed: hide ? [row(1).id] : [],
              total,
              typeCounts: { a: total },
            },
      )
      return true
    }
    await page.hot(tap('课程'))
    await page.onReachBottom()
    await vi.advanceTimersByTimeAsync(5000)
    expect(calls).toBe(2)
    expect(page.data.running).toBe(false)
    expect(page.data.matches).toBe(total)
    expect(page.data.total).toBe(total)
    expect(page.data.rows).toHaveLength(total)
    expect(page.data.rows[0].id).toBe(row(hide ? 2 : 1).id)
    page.onUnload()
  } finally {
    vi.useRealTimers()
  }
})

it('磁力链接和密码分别复制，长链接不重复发送给视图，页面关闭后丢弃回调', async () => {
  owned = true
  const url = 'magnet:?xt=urn:btih:'.padEnd(8192, 'a')
  intercept = (op) => {
    if (op.url.endsWith('/resource/25'))
      ok(op, { ...row(25), type: 'magnet', cost, balance, isUnlocked: true })
    else if (op.url.endsWith('/detail')) ok(op, { url, extractionCode: pin })
    else return false
    return true
  }
  const d = await mount('detail')
  await d.login()
  expect(d.data.hasShare).toBe(false)
  patches.mockClear()
  d.copy()
  const link = host.setClipboardData.mock.lastCall![0]
  expect(link.data).toBe(url)
  link.success!()
  expect(patches).toHaveBeenCalledExactlyOnceWith({ copyStatus: 'success' })
  d.copyCode()
  const code = host.setClipboardData.mock.lastCall![0]
  expect(code.data).toBe('AB12')
  code.fail()
  expect(d.data.manual).toBe('AB12')
  d.onHide()
  code.fail()
  expect(d.data.manual).toBe('')
  pin = undefined
  await d.onShow()
  d.copyCode()
  expect(host.setClipboardData).toHaveBeenCalledTimes(2)
})

it('确认解锁直接展示本次回执，故障的二次查询不能遮住已付费的链接', async () => {
  balance = 7
  const detail = await mount('detail')
  await detail.login()
  host.request.mockClear()
  intercept = (op) => {
    if (op.url.endsWith('/unlock'))
      ok(op, { url: 'https://receipt.test', extractionCode: 'ABCD', balance: 6, charged: 1 })
    else op.fail()
    return true
  }
  await Promise.all([detail.unlock(), detail.unlock()])
  expect(host.request).toHaveBeenCalledTimes(1)
  expect(detail.data).toMatchObject({
    busy: false,
    balance: 6,
    error: '',
    item: { isUnlocked: true },
    link: { url: 'https://receipt.test', extractionCode: 'ABCD' },
  })
  detail.copy()
  expect(host.setClipboardData.mock.lastCall![0].data).toBe('https://receipt.test 提取码：ABCD')
  detail.onHide()
  detail.copy()
  expect(host.setClipboardData).toHaveBeenCalledTimes(1)
})

it('解锁明确发生幂等冲突时重新报价，下一次手动确认才更换请求键', async () => {
  balance = 5
  const detail = await mount('detail')
  await detail.login()
  intercept = (op) => {
    if (!op.url.endsWith('/unlock')) return false
    fail(op, 'IDEMPOTENCY_CONFLICT', 409)
    return true
  }
  await detail.unlock()
  expect(detail.data.notice).toContain('IDEMPOTENCY_CONFLICT')
  expect(calls('/unlock')).toHaveLength(1)
  intercept = () => false
  await detail.unlock()
  const keys = calls('/unlock').map((op) => op.header!['Idempotency-Key'])
  expect(keys).toHaveLength(2)
  expect(keys[1]).not.toBe(keys[0])
  expect(detail.data.link?.url).toBe('https://share.test')
})

it('换号后仅恢复原页数，新列表重叠时不会为了凑行数连续请求', async () => {
  const search = await mount('search')
  await search.onShow()
  await search.hot(tap('资料'))
  await search.onReachBottom()
  search.onHide()
  const me = await mount('account')
  await me.login()
  let pages = 0
  intercept = (op) => {
    if (!op.url.includes('/search?')) return false
    pages++
    ok(op, { items: [row(pages), row(pages + 1)], nextCursor: pages < 4 ? 'new-' + pages : '' })
    return true
  }
  await search.onShow()
  expect(pages).toBe(2)
  expect(search.data.rows.map((r) => r.id)).toEqual(['1', '2', '3'])
  expect(search.data.more).toBe(true)
  await search.onReachBottom()
  expect(calls('/search?').slice(-1)[0].url).toContain('cursor=new-2')
  expect(search.data.rows).toHaveLength(4)
})

it.each([true, false])('换号恢复按新任务续轮询，续页撤回前页资源，空页 %s', async (empty) => {
  vi.useFakeTimers()
  try {
    const search = await mount('search')
    await search.onShow()
    await search.hot(tap('资料'))
    await search.onReachBottom()
    search.onHide()
    await vi.advanceTimersByTimeAsync(70000)
    await (await mount('account')).login()
    let polls = 0
    const base = { snapshot: 'live', running: true, total: 2, typeCounts: { a: 2 } }
    intercept = (op) => {
      if (!op.url.includes('/search?')) return false
      if (op.url.includes('poll=1')) {
        polls++
        ok(op, { ...base, items: [], removed: ['1'], running: polls < 2 })
      } else if (op.url.includes('cursor=second')) {
        ok(op, { ...base, items: empty ? [] : [row(3)], removed: ['1'], nextCursor: 'third' })
      } else if (op.url.includes('cursor=third')) {
        ok(op, { ...base, items: [row(3)], removed: ['1'], running: false })
      } else ok(op, { ...base, items: [row(1), row(2)], nextCursor: 'second' })
      return true
    }
    await search.onShow()
    expect(search.data.rows.map((r) => r.id)).toEqual(empty ? ['2'] : ['2', '3'])
    await vi.advanceTimersByTimeAsync(1)
    expect(search.data.running).toBe(true)
    await vi.advanceTimersByTimeAsync(2500)
    expect(polls).toBe(2)
    expect(search.data.running).toBe(false)
    if (empty) await search.onReachBottom()
    expect(search.data.rows.map((r) => r.id)).toEqual(['2', '3'])
    search.onUnload()
  } finally {
    vi.useRealTimers()
  }
})

it('普通翻页与换号恢复都能终止循环游标，避免反复请求同一页', async () => {
  const search = await mount('search')
  await search.onShow()
  let count = 0
  intercept = (op) => {
    if (!op.url.includes('/search?')) return false
    count++
    ok(op, { items: [row(count)], nextCursor: count < 6 ? 'repeated' : '' })
    return true
  }
  await search.hot(tap('教材'))
  await search.onReachBottom()
  await search.onReachBottom()
  expect(count).toBe(2)
  expect(search.data.more).toBe(false)
  search.onHide()
  await (await mount('account')).login()
  await search.onShow()
  expect(search.data.more).toBe(false)
  await search.onReachBottom()
  expect(count).toBe(4)
})

it('免费解锁无提取码时只复制地址，注销后立即清空详情和授权', async () => {
  cost = 0
  const page = await mount('detail')
  await page.login()
  intercept = (op) => {
    if (!op.url.endsWith('/unlock')) return false
    ok(op, { url: 'https://free.test', charged: 0, balance: 0 })
    return true
  }
  await page.unlock()
  page.copy()
  expect(host.setClipboardData.mock.lastCall![0].data).toBe('https://free.test')
  const api = await import('../src/basic/api')
  await api.logout()
  expect(page.data).toMatchObject({ link: null, balance: 0, logged: false })
  page.copy()
  expect(host.setClipboardData).toHaveBeenCalledTimes(1)
  page.onUnload()
})

it('解锁断线回调晚于隐藏时不再触发复核，也不会改写页面', async () => {
  balance = 3
  const page = await mount('detail')
  await page.login()
  let pending!: Request
  intercept = (op) => {
    pending = op
    return true
  }
  const unlock = page.unlock()
  page.onHide()
  patches.mockClear()
  pending.fail()
  await unlock
  expect(calls('/resource/25')).toHaveLength(2)
  expect(patches).not.toHaveBeenCalled()
})

it('返回个人页后旧页面请求才报告失效，立刻关闭表单并清空资料', async () => {
  const page = await mount('account')
  balance = 12
  await page.login()
  const api = await import('../src/basic/api')
  page.onHide()
  let pending!: Request
  intercept = (op) => {
    pending = op
    return true
  }
  const check = api.verifySession()
  await page.onShow()
  page.open()
  page.input(input('PRIVATE-CODE'))
  fail(pending, 'EXPIRED', 401)
  await expect(check).rejects.toThrow('EXPIRED')
  expect(page.data).toMatchObject({
    nickname: '',
    balance: 0,
    logged: false,
    code: '',
    panel: false,
    ready: true,
  })
  expect(page.data.notice).toContain('重新登录')
  page.onUnload()
})

it('选择头像后压缩期间切换账号，旧账号头像和昵称不能写入新账号', async () => {
  const page = await mount('account')
  await page.login()
  page.edit()
  page.chooseAvatar({ detail: { avatarUrl: 'wxfile://first' } })
  let compress!: Parameters<typeof wx.compressImage>[0]
  host.compressImage.mockImplementationOnce((op) => {
    compress = op
  })
  const save = page.save({ detail: { value: { nickname: '上个账号' } } })
  const api = await import('../src/basic/api')
  await api.signIn(() => true)
  compress.success({ tempFilePath: 'small.jpg' })
  await save
  expect(calls('/me/profile')).toHaveLength(0)
  expect(page.data).toMatchObject({ editing: false, avatarPath: '', busy: false, nickname: '' })
  await page.onShow()
  expect(page.data.logged).toBe(true)
})

it('快速重复点退出只弹一次，确认期间换账号不注销新会话', async () => {
  const page = await mount('account')
  await page.login()
  let modal!: Parameters<typeof wx.showModal>[0]
  host.showModal.mockImplementationOnce((op) => {
    modal = op
  })
  const first = page.logout()
  await page.logout()
  expect(host.showModal).toHaveBeenCalledTimes(1)
  const api = await import('../src/basic/api')
  await api.signIn(() => true)
  modal.success({ confirm: true })
  await first
  expect(api.active()).toBe(true)
  expect(calls('/auth/mini/session').filter((op) => op.method === 'DELETE')).toHaveLength(0)
})

it('以游客身份离开我的，在详情登录后返回直接加载新会话', async () => {
  const page = await mount('account')
  await page.onShow()
  page.onHide()
  const detail = await mount('detail')
  await detail.login()
  detail.credits()
  detail.onUnload()
  await page.onShow()
  expect(page.data).toMatchObject({ logged: true, nickname: '读者', resume: '25' })
  expect(calls('/me')).toHaveLength(1)
})

it('长列表进出详情不传输授权字段，也不重发列表', async () => {
  const page = await mount('search')
  await page.onShow()
  let start = 0
  intercept = (op) => {
    if (!op.url.includes('/search?')) return false
    const items = Array.from({ length: 20 }, () => ({
      ...row(++start),
      title: '星空资料'.repeat(30),
      isUnlocked: true,
    }))
    ok(op, { items, nextCursor: String(start) })
    return true
  }
  await page.hot(tap('星空'))
  for (let n = 0; n < 9; n++) await page.onReachBottom()
  expect(page.data.rows).toHaveLength(200)
  expect(page.data.rows.every((row) => !('isUnlocked' in row))).toBe(true)
  patches.mockClear()
  page.onHide()
  await page.onShow()
  expect(patches).not.toHaveBeenCalled()
  expect(page.data.rows).toHaveLength(200)
  page.onUnload()
})

it('搜索列表不保存授权，登录失效后触底不得继续用旧游标', async () => {
  const me = await mount('account')
  await me.login()
  me.onHide()
  const page = await mount('search')
  await page.onShow()
  intercept = (op) => {
    if (!op.url.includes('/search?')) return false
    ok(op, { items: [{ ...row(25), isUnlocked: true }], nextCursor: 'private' })
    return true
  }
  await page.hot(tap('资料'))
  expect(page.data.rows[0]).not.toHaveProperty('isUnlocked')
  intercept = () => false
  const api = await import('../src/basic/api')
  await api.logout()
  expect(page.data.rows[0]).not.toHaveProperty('isUnlocked')
  await page.onReachBottom()
  expect(calls('/search?')).toHaveLength(2)
  expect(calls('/search?')[1].url).not.toContain('cursor=')
  expect(calls('/search?')[1].header).not.toHaveProperty('Authorization')
  page.onUnload()
  patches.mockClear()
  await api.signIn(() => true)
  expect(patches).not.toHaveBeenCalled()
})

it('解锁成功响应缺少链接时用摘要核实，保留已购授权且不再扣费', async () => {
  balance = 3
  const detail = await mount('detail')
  await detail.login()
  intercept = (op) => {
    if (!op.url.endsWith('/unlock')) return false
    owned = true
    balance--
    ok(op, {})
    return true
  }
  await detail.unlock()
  await detail.unlock()
  expect(calls('/unlock')).toHaveLength(1)
  expect(calls('/detail')).toHaveLength(1)
  expect(detail.data).toMatchObject({ link: { url: 'https://share.test' }, balance: 2 })
})

it('后台补齐期间离页暂停，返回后静默补行，保留现有分组和预览顺序', async () => {
  vi.useFakeTimers()
  try {
    config.panTypes.push({ code: 'b', label: '夸克网盘', enabled: true })
    const page = await mount('search')
    await page.onShow()
    const first = { ...row(1), type: 'b' }
    const summary = { snapshot: 'task', grouped: true }
    let polls = 0
    intercept = (o) => {
      const poll = o.url.includes('poll=1')
      ok(
        o,
        poll
          ? ++polls === 1
            ? {
                ...summary,
                items: [first, { ...row(3), type: 'b' }],
                typeCounts: { b: 3 },
                total: 3,
                running: true,
              }
            : {
                ...summary,
                items: [row(2), { ...row(3), type: 'b' }, first],
                typeCounts: { a: 1, b: 5 },
                total: 6,
                running: false,
              }
          : { ...summary, items: [first], typeCounts: { b: 1 }, running: true },
      )
      return true
    }
    await page.hot(tap('课程'))
    page.onHide()
    await vi.advanceTimersByTimeAsync(3000)
    expect(calls('/search?')).toHaveLength(1)
    await page.onShow()
    await vi.advanceTimersByTimeAsync(1)
    expect(page.data.running).toBe(true)
    expect(page.data.groups[0].count).toBe(3)
    expect(page.data.rows[0].id).toBe(first.id)
    await vi.advanceTimersByTimeAsync(2500)
    expect(calls('/search?')[1].url).toContain('snapshot=task&poll=1')
    expect(page.data.groups.map((g) => [g.code, g.count])).toEqual([
      ['b', 5],
      ['a', 1],
    ])
    expect(page.data.rows[0].id).toBe(first.id)
    expect(page.data.running).toBe(false)
    await vi.advanceTimersByTimeAsync(5000)
    expect(calls('/search?')).toHaveLength(3)
    page.onUnload()
  } finally {
    vi.useRealTimers()
  }
})

it.each([
  'empty',
  'ordinary',
  'offline',
  'switch',
  'cancel',
  'more',
  'expired',
  'unavailable',
  'replace',
])('单盘轮询处理空页、下架、超时和换词 %s', async (kind) => {
  vi.useFakeTimers()
  try {
    const page = await mount('search')
    await page.onShow()
    let polls = 0
    let pending!: Request
    intercept = (o) => {
      if (o.url.includes('poll=1')) {
        polls++
        if (kind === 'switch' || kind === 'cancel') {
          pending = o
          return true
        }
        if (kind === 'offline') {
          o.fail?.()
          return true
        }
        if (polls === 1)
          ok(o, {
            items: [],
            running: true,
            total: kind === 'empty' ? undefined : 4,
            typeCounts: { a: 4 },
          })
        else if (kind === 'expired') fail(o, 'CURSOR_INVALID')
        else
          ok(o, {
            items: [row(2)],
            removed: kind === 'more' ? [] : [row(1).id],
            running: false,
            total: kind === 'more' ? 5 : kind === 'unavailable' ? undefined : 1,
            typeCounts: kind === 'unavailable' ? undefined : { a: 1 },
            snapshot: 'task',
          })
      } else
        ok(o, {
          snapshot: 'task',
          items: kind === 'empty' ? [] : kind === 'replace' ? [row(1)] : [row(1), row(2)],
          running: true,
          nextCursor: 'more',
        })
      return true
    }
    await page.hot(tap('课程'))
    await vi.advanceTimersByTimeAsync(2500)
    expect(page.data.running).toBe(true)
    if (kind === 'switch' || kind === 'cancel') {
      page.onHide()
      if (kind === 'cancel') pending.fail?.()
      else ok(pending, { items: [], running: false })
      await vi.advanceTimersByTimeAsync(3000)
      expect(polls).toBe(1)
    } else {
      await vi.advanceTimersByTimeAsync(37000)
      expect(page.data.running).toBe(false)
      expect(page.data.more).toBe(kind === 'more' || kind === 'offline' || kind === 'expired')
      if (kind === 'expired') expect(polls).toBe(2)
      if (kind === 'offline' || kind === 'more' || kind === 'expired')
        expect(page.data.rows).toHaveLength(2)
      else expect(page.data.rows.map((item) => item.id)).toEqual([row(2).id])
    }
    page.onUnload()
  } finally {
    vi.useRealTimers()
  }
})
it.each(['empty', 'grouped', 'manual', 'expired'])(
  '轮询中断保留可操作状态，原任务最多自动恢复一次 %s',
  async (mode) => {
    vi.useFakeTimers()
    try {
      const page = await mount('search')
      await page.onShow()
      let online = false
      intercept = (o) => {
        if (o.url.includes('poll=1')) {
          if (online)
            ok(o, {
              snapshot: 's',
              items: [row(2)],
              running: false,
              grouped: mode !== 'empty',
              total: 1,
              typeCounts: { a: 1 },
            })
          else o.fail()
        } else if (o.url.includes('type=a'))
          ok(o, {
            snapshot: 's',
            items: [],
            running: true,
            typeCounts: { b: 1 },
            total: 0,
            nextCursor: 'late',
          })
        else
          ok(o, {
            snapshot: 's',
            items: [row(2)],
            grouped: true,
            total: 1,
            typeCounts: { a: 1 },
            running: true,
          })
        return true
      }
      await page.hot(tap('abc'))
      if (mode === 'empty') await page.selectDrive(tap('a'))
      await vi.advanceTimersByTimeAsync(38000)
      expect(page.data.running).toBe(false)
      expect(page.data).toMatchObject({ interrupted: true, error: '' })
      const n = calls('/search?').length
      const network = host.onNetworkStatusChange.mock.lastCall![0]
      network({ isConnected: false })
      page.onHide()
      network({ isConnected: true })
      await vi.advanceTimersByTimeAsync(mode === 'expired' ? 300000 : 3000)
      expect(calls('/search?')).toHaveLength(n)
      online = mode !== 'manual'
      await page.onShow()
      await vi.advanceTimersByTimeAsync(1)
      if (mode === 'expired') {
        expect(calls('/search?')).toHaveLength(n)
        expect(page.data.error).toContain('过期')
      } else {
        expect(calls('/search?')).toHaveLength(n + 1)
        expect(calls('/search?')[n].url).toContain('snapshot=s&poll=1')
        if (mode === 'manual') {
          network({ isConnected: true })
          page.onHide()
          await page.onShow()
          await vi.advanceTimersByTimeAsync(5000)
          expect(calls('/search?')).toHaveLength(n + 1)
          expect(page.data).toMatchObject({ interrupted: true, error: '' })
          online = true
          await page.retry()
          await vi.advanceTimersByTimeAsync(1)
          expect(calls('/search?')).toHaveLength(n + 2)
        }
        expect(page.data.error).toBe('')
        expect(page.data.rows[0].id).toBe('2')
      }
      page.onUnload()
      expect(host.offNetworkStatusChange).toHaveBeenCalledWith(network)
    } finally {
      vi.useRealTimers()
    }
  },
)
it('计数不变也收紧快照期限，到期前不重复查询', async () => {
  vi.useFakeTimers()
  try {
    const page = await mount('search')
    await page.onShow()
    intercept = (o) => {
      ok(o, {
        items: [row(2)],
        snapshot: 's',
        grouped: true,
        running: true,
        total: 1,
        typeCounts: { a: 1 },
        remainingMs: o.url.includes('poll=1') ? 100 : 290000,
      })
      return true
    }
    await page.hot(tap('abc'))
    await vi.advanceTimersByTimeAsync(5000)
    expect(calls('/search?')).toHaveLength(2)
    expect(page.data.error).toContain('过期')
    page.onUnload()
  } finally {
    vi.useRealTimers()
  }
})
