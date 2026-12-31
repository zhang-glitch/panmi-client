// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils'
import { choose } from '../fields'
import { test, expect, vi } from 'vitest'
import { ref } from 'vue'
import { mountLogic, setupWeb } from '../setup'
import { useHealth } from '@/views/admin/sources/composables/useHealth'
import { adminPage, response } from '../mocks/admin'
import { catalog, searchConfig, sourceStatus } from '../fixtures/admin'
import { introduction, plugins } from '@/views/admin/sources/introductions'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
setupWeb()
test('管理端帮助按主题给出图示与说明，关闭保留筛选和未保存开关', async () => {
  const { view, click, fill, writes } = await adminPage('sources')
  await fill('.filter input', 'main')
  await fill('[aria-label=main]', false)
  await click('搜索来源说明')
  expect(view.get('.config-guide .diagram').text()).toContain('参与主搜')
  expect(view.get('.config-guide').text()).toContain('所有页')
  await click('关闭')
  await click('统计说明')
  expect(view.get('dialog').text()).toContain('80%')
  await view.get('dialog').trigger('cancel')
  await flushPromises()
  expect(view.find('dialog').exists()).toBe(false)
  expect((view.get('[aria-label=main]').element as HTMLInputElement).checked).toBe(false)
  expect(view.get('[data-panel=channels] .summary-count').text()).toContain('匹配 1 项')
  expect(writes()).toHaveLength(0)
  const help = view.get('[data-panel=channels] .legend button[aria-label="可用度与有结果率说明"]')
  expect(help.text()).toBe('可用度')
  await help.trigger('click')
  expect(view.get('.guide-terms details[open]').text()).toContain('两者都以调用次数')
  expect(view.findAll('.guide-terms details')).toHaveLength(6)
  await click('关闭')
})
test('来源功能、按类型合并、跨版本和时段、异常筛选及日趋势', async () => {
  expect(Object.keys(plugins)).toHaveLength(74)
  expect(introduction('plugins', 'unknown')).toContain('站点')
  expect(introduction('channels', 'BooksRealm')).toContain('图书')
  const { view, click, writes, fill } = await adminPage('sources', (c) => {
    if (c.path === '/admin/search-sources') return response(sourceStatus)
    if (c.path.endsWith('/probe'))
      return c.body.keyword === '错'
        ? response({ message: '请换关键词' }, 400)
        : response({ status: 'ok', count: 2, durationMs: 315, titles: ['摄影教程'] })
  })
  const panel = () => view.get('[data-panel=channels]')
  const card = async (i: number) => panel().findAll('.overview button')[i].trigger('click')
  await card(2)
  expect(panel().findAll('.admin-entry')).toHaveLength(1)
  expect(panel().text()).toContain('90%')
  expect(panel().text()).toContain('70%')
  expect(panel().get('.bulk .danger').text()).toContain('1')
  await click('近 30 天')
  expect(panel().text()).toContain('95%')
  await click('详情与试搜')
  expect(panel().findAll('.trend button')).toHaveLength(30)
  const day = panel().get('.trend button')
  for (const e of ['focus', 'mouseenter', 'click']) await day.trigger(e)
  expect(panel().text()).toContain('无调用样本')
  await click('今天')
  expect(panel().text()).toContain('成功 9/10')
  const probe = async (keyword: string) => {
    await fill('[aria-label=试搜关键词]', keyword)
    await panel().get('.diagnosis form').trigger('submit')
    await flushPromises()
  }
  await probe('错')
  expect(panel().text()).toContain('请换关键词')
  await probe('教程')
  expect(panel().text()).toContain('摄影教程')
  expect(writes()[1].body).toEqual({ kind: 'channel', id: 'main', keyword: '教程' })
  await click('收起')
  await card(1)
  expect(panel().findAll('.admin-entry')).toHaveLength(1)
  await card(3)
  expect(panel().findAll('.admin-entry')).toHaveLength(2)
  await card(3)
  await choose(view, 'issues', '来源排序')
  await click('下架频道')
  expect(panel().text()).toContain('上游已移除')
  await click('新增频道')
  await fill('[aria-label=频道标识]', 'BooksRealm')
  await panel().get('.pending-entry').trigger('submit')
  await click('BooksRealm')
  expect(panel().text()).toContain('请先保存新增')
  await fill('.filter input', '图书')
  expect(panel().findAll('.admin-entry')).toHaveLength(1)
})
test('统计定位只选中目标插件，编辑关键词后才模糊匹配同前缀插件', async () => {
  const plugins = ['dyyjpro', 'dyyj'].map((id) => ({ id, name: id, enabled: true }))
  const { view, fill } = await adminPage('sources?kind=plugin&id=dyyj', (c) => {
    if (c.path.endsWith('/search_config')) return response({ ...searchConfig, plugins })
  })
  const panel = view.get('[data-panel=plugins]')
  expect(panel.get('.bulk .danger span').text()).toBe('1')
  expect(panel.find('[aria-label=dyyjpro]').exists()).toBe(false)
  expect(panel.get('.expanded').text()).toContain('dyyj')
  await fill('[data-panel=plugins] .filter input', 'dyy')
  expect(panel.get('.bulk .danger span').text()).toBe('2')
})
test('运行轮询复用历史，跨北京时间零点或完整刷新失败后重读历史', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
  vi.setSystemTime(new Date('2026-12-27T15:59:15Z'))
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  const paths: string[] = []
  let failed = false
  vi.stubGlobal('fetch', async (url: string) => {
    paths.push(url)
    if (url.endsWith('?live=1')) return response({ runtime: null })
    if (failed) return response({ message: '读取失败' }, 503)
    return response(sourceStatus)
  })
  const { state } = mountLogic(() => useHealth(ref(1)))
  await flushPromises()
  async function tick() {
    vi.advanceTimersByTime(30000)
    await flushPromises()
  }
  const history = () => state.get('channels', 'main').byDay
  const cached = history()
  expect(cached?.size).toBe(1)
  await tick()
  expect(state.runtime).toBeNull()
  expect(history()).toBe(cached)
  await tick()
  expect(history()).not.toBe(cached)
  failed = true
  await state.refresh()
  expect(state.error).toBeTruthy()
  failed = false
  await tick()
  expect(state.error).toBe('')
  const full = '/api/admin/search-sources'
  expect(paths).toEqual([full, full + '?live=1', full, full, full])
})
test('轮询期间保存新版本会补读一次，不并发请求', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  let release!: (value: Response) => void
  const fetch = vi.fn(async (url: string) =>
    url.endsWith('?live=1')
      ? new Promise<Response>((resolve) => {
          release = resolve
        })
      : response(sourceStatus),
  )
  vi.stubGlobal('fetch', fetch)
  const version = ref<number>()
  const { state } = mountLogic(() => useHealth(version))
  vi.advanceTimersByTime(30000)
  expect(fetch).not.toHaveBeenCalled()
  version.value = 1
  await flushPromises()
  vi.advanceTimersByTime(30000)
  version.value = 2
  await flushPromises()
  expect(fetch).toHaveBeenCalledTimes(2)
  release(response({ runtime: null }))
  await flushPromises()
  expect(fetch).toHaveBeenCalledTimes(3)
  expect(fetch.mock.calls[2][0]).toBe('/api/admin/search-sources')
  expect(state.busy).toBe(false)
})
test('统计跳转定位停用插件，试搜不改变草稿，运行快照仅可见时刷新', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  const state = structuredClone(sourceStatus)
  let live = 0
  const { view, calls, click, writes, go } = await adminPage('sources?kind=plugin&id=cyg', (c) => {
    if (c.path === '/admin/search-sources') return response(state)
    if (c.path.endsWith('?live=1')) {
      live++
      return response({ runtime: state.runtime })
    }
    if (c.path.endsWith('/probe'))
      return response({ status: 'empty', count: 0, durationMs: 100, titles: [] })
  })
  const panel = view.get('[data-panel=plugins]')
  expect(panel.text()).toContain('自动冷却')
  await panel.get('input[aria-label=试搜关键词]').setValue('片名')
  await panel.get('form').trigger('submit')
  await flushPromises()
  expect(panel.text()).toContain('请求成功')
  expect(writes()[0].body.kind).toBe('plugin')
  expect(view.find('.admin-save').exists()).toBe(false)
  async function tick() {
    vi.advanceTimersByTime(30000)
    await flushPromises()
  }
  const item = state.runtime.sources[1]
  state.runtime.version = 2
  item.circuit = 'half_open'
  await tick()
  expect(panel.text()).toContain('恢复探测')
  expect(panel.text()).toContain('不一致')
  item.circuit = 'closed'
  await tick()
  expect(panel.text()).toContain('未在搜索窗口')
  item.lastStatus = 'failed'
  await tick()
  expect(panel.text()).toContain('执行失败')
  expect(panel.text()).toContain('60%')
  state.runtime.sources = []
  await tick()
  expect(view.text()).toContain('未加载')
  hidden.mockReturnValue(true)
  await tick()
  expect(live).toBe(4)
  expect(view.find('[aria-label="刷新数据"]').exists()).toBe(false)
  await click('近 7 天')
  expect(calls.filter((c) => c.path === '/admin/search-sources')).toHaveLength(2)
  await go('reports')
  hidden.mockReturnValue(false)
  await tick()
  expect(live).toBe(4)
})
test('历史加载异常可重试，离线仍可查阅配置，缺少时间范围时不绘制空图', async () => {
  let failed = true
  const { view, click } = await adminPage('sources?kind=channel', (c) => {
    if (c.path === '/admin/search-sources' && failed) return response({ message: '读取失败' }, 503)
  })
  expect(view.text()).toContain('数据未更新')
  await click('统计说明')
  expect(view.get('dialog').text()).not.toContain('运行版本 v')
  await click('关闭')
  failed = false
  await click('重试')
  await click('主频道')
  expect(view.text()).toContain('状态未知')
  expect(view.find('.trend').exists()).toBe(false)
})
test('下架来源保留上次运行结果，同时只提示一次已跳过', async () => {
  const state = structuredClone(sourceStatus)
  state.runtime.sources[0].id = 'lost'
  const { view } = await adminPage('sources', (c) => {
    if (c.path === '/admin/search-sources') return response(state)
  })
  const row = view.findAll('.source-row').find((el) => el.find('[aria-label=lost]').exists())!
  expect(row.get('.runtime').text()).toContain('有结果')
  expect(row.text().match(/已跳过/g)).toHaveLength(1)
})
test('下架项可停不可启，过滤与批量修改范围一致，自定义标识去重且可删除', async () => {
  const { view, click, confirm, fill, writes } = await adminPage('sources')
  expect(view.text().match(/已跳过/g)).toHaveLength(1)
  await choose(view, '不可用', '来源状态')
  const channels = view.get('[data-panel=channels]')
  const batch = () => channels.get('.bulk button')
  expect(channels.findAll('.bulk button')).toHaveLength(1)
  expect(batch().text()).toContain('批量停用')
  expect(batch().get('span').text()).toBe('1')
  await batch().trigger('click')
  await flushPromises()
  expect(view.get('[aria-label=lost]').attributes()).toHaveProperty('disabled')
  expect(channels.find('.bulk button').exists()).toBe(false)
  await choose(view, '已停用', '来源状态')
  await fill('.filter input', 'mine')
  expect(view.findAll('[data-panel=channels] .admin-entry')).toHaveLength(1)
  confirm.mockReturnValueOnce(false)
  expect(batch().get('span').text()).toBe('1')
  await batch().trigger('click')
  await flushPromises()
  expect(batch().get('span').text()).toBe('1')
  await batch().trigger('click')
  await flushPromises()
  await choose(view, '参与搜索', '来源状态')
  await click('清除筛选')
  await click('新增频道')
  await fill('[aria-label="频道标识"]', 'MAIN')
  expect(view.text()).toContain('标识已存在')
  await fill('[aria-label="频道标识"]', 'Study')
  await view.get('form').trigger('submit')
  expect((view.get('[aria-label=Study]').element as HTMLInputElement).checked).toBe(false)
  confirm.mockReturnValueOnce(false)
  await click('删除', 1)
  await click('删除', 1)
  expect(view.find('[aria-label=Study]').exists()).toBe(false)
  await click('保存并生效')
  expect(writes()[0].body.value.channels.map((x: any) => x.enabled)).toEqual([true, false, true])
})
test('插件参数仅回传环境引用，网盘筛选期间禁止排序', async () => {
  const { view, click, fill, writes } = await adminPage('sources')
  await view.get('.source-segments button:nth-child(2)').trigger('click')
  await fill('input[type=number]', '5')
  await choose(view, 'desc', '方向')
  await choose(view, '', 'cookie')
  await choose(view, 'env:PANMI_PLUGIN_AIPAN_PROXY', 'proxy')
  await fill('[aria-label=cyg]', true)
  await view.get('.source-segments button:nth-child(3)').trigger('click')
  await view.get('[data-panel=panTypes] .chip').trigger('click')
  await fill('[data-panel=panTypes] .filter input', '盘')
  expect(view.get('.handle').attributes()).toHaveProperty('disabled')
  await fill('[data-panel=panTypes] .filter input', '')
  await fill('[aria-label="乙盘"]', false)
  await view.get('.handle').trigger('keydown.down')
  await click('保存并生效')
  const body = writes()[0].body.value
  expect(body.plugins[0].options).toEqual({ page: '5', order: 'desc' })
  expect(body.plugins[1].options).toEqual({ proxy: 'env:PANMI_PLUGIN_AIPAN_PROXY' })
  expect(body.panTypes.map((x: any) => x.code)).toEqual(['a', 'b'])
})
test('上游目录和统计同时失败只显示一个入口，一次重试恢复两项', async () => {
  let offline = true
  const { view, click, calls } = await adminPage('sources', ({ path }) => {
    if (offline && ['/admin/search-catalog', '/admin/search-sources'].includes(path))
      return response({ message: '网络异常' }, 503)
  })
  expect(view.findAll('.retry-note')).toHaveLength(1)
  expect(view.get('.retry-note').text()).toContain('上游目录和运行数据未更新')
  expect(view.text()).not.toContain('运行状态暂不可用')
  offline = false
  await click('重试')
  expect(view.find('.retry-note').exists()).toBe(false)
  for (const path of ['/admin/search-catalog', '/admin/search-sources'])
    expect(calls.filter((c) => c.path === path)).toHaveLength(2)
})
test('目录单独失败只重新读取目录，主动检查异常保留已有版本', async () => {
  let offline = true
  const { view, click, calls } = await adminPage('sources', ({ path }) => {
    if (offline && path === '/admin/search-catalog') return response({ message: '目录读取失败' }, 503)
  })
  offline = false
  await click('重试')
  expect(view.find('.retry-note').exists()).toBe(false)
  expect(calls.filter((c) => c.path === '/admin/search-sources')).toHaveLength(1)
  offline = true
  await click('检查更新')
  expect(view.get('.retry-note').text()).toContain('目录读取失败')
})

test('目录不可用时可重新预览尚未同步的来源', async () => {
  let count = 0
  const { view, click } = await adminPage('sources', (call) => {
    if (call.path === '/admin/search-catalog')
      return ++count === 1
        ? response({ message: '目录不可用' }, 503)
        : response({ ...catalog, currentVersion: null, syncedAt: null })
  })
  expect(view.text()).toContain('目录不可用')
  await click('检查更新')
  expect(view.text()).toContain('尚未同步')
  await click('关闭')
  expect(view.find('dialog').exists()).toBe(false)
})

test('取消确认不写入，预览过期时仅在对话框提示冲突', async () => {
  const { view, click, confirm, fill, writes } = await adminPage('sources', (call) => {
    if (call.path === '/admin/search-catalog' && call.method === 'POST')
      return response({ message: '请重新预览' }, 409)
  })
  await click('检查更新')
  expect(view.text()).toContain('同名冲突')
  await fill('dialog input', '过期')
  confirm.mockReturnValueOnce(false)
  await click('确认同步')
  expect(writes()).toHaveLength(0)
  await click('确认同步')
  expect(view.get('dialog .el-message--error').text()).toContain('请重新预览')
  expect(view.findAll('.el-message--error')).toHaveLength(1)
  await click('关闭')
  expect(view.find('dialog').exists()).toBe(false)
})

test('导入后重新预览，回退使用新的目录版本', async () => {
  let revision = 0
  const { click, fill, writes } = await adminPage('sources', (call) => {
    if (call.path !== '/admin/search-catalog') return
    if (call.method === 'POST') {
      revision++
      return response(searchConfig)
    }
    return response(catalog, 200, '"preview-' + revision + '"')
  })
  await click('检查更新')
  await fill('dialog input', '导入')
  await click('确认同步')
  expect(writes()[0].headers.get('If-Match')).toBe('"preview-0"')
  expect(writes()[0].body).toEqual({ token: 'token', reason: '导入', action: 'sync' })
  await click('检查更新')
  await fill('dialog input', '恢复')
  await click('回退')
  expect(writes()[1].headers.get('If-Match')).toBe('"preview-1"')
  expect(writes()[1].body).toEqual({ token: 'token', reason: '恢复', action: 'rollback' })
})

test('长频道列表分页，新增后定位末页且筛选可收起分页', async () => {
  const channels = Array.from({ length: 17 }, (_, i) => ({
    id: 'test_' + i,
    name: '示例' + i,
    enabled: true,
  }))
  const { view, click, fill, writes } = await adminPage('sources', (call) => {
    if (call.path.endsWith('/search_config')) return response({ ...searchConfig, channels })
  })
  await click('下一页')
  expect(view.get('.source-pages').text()).toContain('2 / 2')
  await click('上一页')
  await click('新增频道')
  await fill('[aria-label=频道标识]', 'last')
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(view.get('.source-pages').text()).toContain('2 / 2')
  await fill('.filter input', 'test_2')
  expect(view.find('.source-pages').exists()).toBe(false)
  expect(writes()).toHaveLength(0)
})

test('复制版本号失败时可手动复制，重试成功后收起提示', async () => {
  const { view } = await adminPage('sources')
  const writeText = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await view.get('[aria-label=复制版本号]').trigger('click')
  await flushPromises()
  expect(view.text()).toContain('请手动复制版本号 old')
  await view.get('[aria-label=复制版本号]').trigger('click')
  await flushPromises()
  expect(writeText).toHaveBeenCalledWith('old')
  expect(view.text()).not.toContain('请手动复制版本号')
})

test('待添加频道可跨分区定位，取消添加后不保存', async () => {
  const { view, click, fill, writes } = await adminPage('sources')
  await click('新增频道')
  await fill('[aria-label=频道标识]', 'next')
  await view.get('.source-segments button:nth-child(2)').trigger('click')
  await view.get('.save-state .link').trigger('click')
  expect(view.get('[data-panel=channels]').attributes('style') || '').not.toContain('display: none')
  await click('取消添加')
  expect(view.find('.channel-entry').exists()).toBe(false)
  expect(view.find('.admin-save').exists()).toBe(false)
  expect(writes()).toHaveLength(0)
})

test('待添加频道可撤销和恢复，重新输入后不能恢复旧草稿', async () => {
  // 撤销和恢复会重建来源面板。此处只需一个已有频道，跨分区和长列表另有用例。
  const { view, click, fill, writes } = await adminPage('sources', (call) => {
    if (call.path === '/admin/config/search_config')
      return response({
        ...searchConfig,
        channels: searchConfig.channels.slice(0, 1),
        plugins: [],
        panTypes: [],
      })
  })
  await click('新增频道')
  await fill('[aria-label=频道标识]', 'extra')
  await click('撤销修改')
  expect(view.find('.admin-save').exists()).toBe(false)
  await click('恢复草稿')
  expect(view.get<HTMLInputElement>('[aria-label=频道标识]').element.value).toBe('extra')
  await click('撤销修改')
  if (!view.find('.pending-entry').exists()) await click('新增频道')
  await fill('[aria-label=频道标识]', 'last')
  expect(view.find('.restore-draft').exists()).toBe(false)
  expect(writes()).toHaveLength(0)
})

test('初次目录加载未结束时重复确认配置不重复请求目录', async () => {
  let finish!: (reply: Response) => void
  const wait = new Promise<Response>((resolve) => {
    finish = resolve
  })
  const { click, calls, view } = await adminPage('sources', (c) => {
    if (c.path === '/admin/search-catalog') return wait
  })
  await click('重新确认')
  expect(calls.filter((c) => c.path === '/admin/search-catalog')).toHaveLength(1)
  finish(response(catalog))
  await flushPromises()
  expect(view.get('[aria-label=复制版本号]').text()).not.toContain('复制版本号')
  view.getComponent(ConfigPanel).vm.$emit('reveal', view.get('.catalog-info').element)
  await flushPromises()
  expect(view.get('[data-panel=channels]').attributes('style') || '').not.toContain('display: none')
})

test.each([true, false])('目录无变更时仅可回退才显示原因输入框（%s）', async (canRollback) => {
  const { view, click } = await adminPage('sources', (call) =>
    call.path === '/admin/search-catalog'
      ? response({ ...catalog, changes: [], pending: false, canRollback })
      : undefined,
  )
  await click('检查更新')
  const dialog = view.get('dialog')
  expect(dialog.text()).toContain('暂无目录变更')
  expect(dialog.text()).not.toContain('确认同步')
  expect(dialog.find('input').exists()).toBe(canRollback)
  expect(dialog.find('.dialog-actions').exists()).toBe(canRollback)
})

test('有待同步目录但不能回退时只展示同步操作', async () => {
  const { view, click } = await adminPage('sources', (call) =>
    call.path === '/admin/search-catalog'
      ? response({ ...catalog, pending: true, canRollback: false })
      : undefined,
  )
  await click('检查更新')
  const actions = view.get('dialog .dialog-actions')
  expect(actions.text()).toBe('确认同步')
  expect(actions.findAll('button')).toHaveLength(1)
})

test('运行快照比所选时间段更晚时仍能查看最近耗时和版本', async () => {
  const { view, click } = await adminPage('sources', (c) => {
    if (c.path === '/admin/search-sources') return response({ ...sourceStatus, history: [] })
  })
  const channels = view.get('[data-panel=channels]')
  expect(channels.get('.no-stats').text()).toContain('最近 348 ms')
  await click('统计说明')
  expect(view.get('dialog').text()).toContain('运行版本 v1')
})
