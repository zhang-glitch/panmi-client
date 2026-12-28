// @vitest-environment jsdom
import { choose } from '../fields'
import { test, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { setupWeb } from '../setup'
import { user } from '../fixtures/portal'
import { searchConfig, pointsConfig, toolConfig } from '../fixtures/admin'
import { adminPage, response } from '../mocks/admin'
setupWeb()
test('双方分别删除不同白名单词时必须选择版本，确认后按新版本保存', async () => {
  let version = 1
  const { view, click, buttons, writes } = await adminPage('search', (call) => {
    if (!call.path.endsWith('search_config')) return
    if (call.method === 'PUT' && version++ === 1) return response({}, 409)
    const search = {
      ...searchConfig.search,
      keywordWhitelist: version === 1 ? ['摄影', '绘画'] : ['摄影'],
    }
    return response({ ...searchConfig, search, ...call.body?.value }, 200, '"' + version + '"')
  })
  await view.findAll('textarea')[1].setValue('绘画')
  await click('保存并生效')
  expect(view.get('dialog.compare .warning').text()).toContain('不再要求命中白名单')
  expect(buttons('应用选择')[0].attributes()).toHaveProperty('disabled')
  await view.get('input[value="mine"]').setValue()
  await click('应用选择')
  expect(writes()).toHaveLength(1)
  await click('保存并生效')
  expect(writes()[1].headers.get('If-Match')).toBe('"2"')
  expect(writes()[1].body.value.search.keywordWhitelist).toEqual(['绘画'])
})
test('并发删除后没有分类时阻止保存，补齐分类后可保存', async () => {
  let first = true
  const { view, click, fill, buttons, writes } = await adminPage('tools', (call) => {
    if (!call.path.endsWith('tool_config')) return
    if (call.method === 'PUT' && first) {
      first = false
      return response({}, 409)
    }
    const categories = [...toolConfig.categories]
    if (first) categories.push({ code: 'art', label: '艺术', order: 2, enabled: true })
    return response({ ...toolConfig, categories, ...call.body?.value }, 200, first ? '"1"' : '"2"')
  })
  await view.get('.remove-category').trigger('click')
  await flushPromises()
  await click('保存并生效')
  expect(view.text()).toContain('请至少保留一个工具分类')
  expect(buttons('保存并生效')[0].attributes()).toHaveProperty('disabled')
  await click('定位问题')
  await click('新增分类')
  await fill('[aria-label="分类标识"]', 'new')
  await fill('[aria-label="分类名称"]', '新分类')
  await view.get('form').trigger('submit')
  await click('保存并生效')
  expect(writes()[1].body.value.categories).toMatchObject([{ code: 'new' }])
})
test('同一分类改名冲突只显示对应字段，保存保留远端新增和状态调整', async () => {
  let version = 1
  const next = {
    ...toolConfig,
    categories: [
      { code: 'game', label: '电玩', enabled: false, order: 1 },
      { code: 'extra', label: '其他', enabled: true, order: 2 },
    ],
  }
  const { view, click, fill, writes } = await adminPage('tools', (call) => {
    if (call.method === 'PUT' && version++ === 1) return response({}, 409)
    if (version > 1 && call.path.endsWith('tool_config'))
      return response({ ...next, ...call.body?.value }, 200, '"2"')
  })
  await view.get('.rename-start').trigger('click')
  await fill('input[aria-label="分类名称（game）"]', '娱乐')
  await click('完成编辑')
  await click('保存并生效')
  await click('稍后处理')
  await click('撤销修改')
  await click('恢复草稿')
  const modal = view.get('dialog.compare')
  expect(modal.get('.kind').text()).toBe('修改')
  expect(modal.get('.differences').text()).not.toContain('其他')
  await modal.get('input[value="mine"]').setValue()
  await click('应用选择')
  await click('保存并生效')
  expect(writes()[1].body.value.categories).toEqual([
    { ...next.categories[0], label: '娱乐' },
    next.categories[1],
  ])
})
test('只有同版本的另一栏目变更也要提示再次保存，并沿用新栏目数据', async () => {
  let writesCount = 0
  const { view, click, fill, writes } = await adminPage('search', (call) => {
    if (call.method === 'PUT' && ++writesCount === 1) return response({}, 409)
    if (writesCount && call.path.endsWith('search_config'))
      return response({ ...searchConfig, channels: [], ...call.body?.value }, 200, '"2"')
  })
  await fill('input[type=number]', '4200')
  await click('保存并生效')
  expect(view.text()).toContain('修改已合并')
  expect(view.find('dialog.compare').exists()).toBe(false)
  await click('保存并生效')
  expect(writes()[1].body.value).toMatchObject({ channels: [], search: { windowMs: 4200 } })
})
test('同键草稿隔离，保存后一页沿用新版本', async () => {
  const { view, go, click, fill, writes, buttons } = await adminPage('sources', (call) => {
    if (call.method === 'PUT')
      return response(
        { key: call.path.split('/').at(-1), version: 2, ...call.body.value },
        200,
        '"2"',
        'applied',
      )
  })
  await click('重新确认')
  await fill('[aria-label="main"]', false)
  await go('search')
  await fill('input[type=number]', '999')
  await click('保存并生效')
  expect(view.get('.input-problem').text()).toContain('1000')
  expect(writes()).toHaveLength(0)
  await fill('input[type=number]', '3200')
  await view.findAll('input[type=number]')[1].setValue(0)
  await fill('textarea', '甲, 乙，甲')
  await view.findAll('textarea')[1].setValue('乙')
  await click('保存并生效')
  expect(writes()[0].body.value).toEqual({
    ...searchConfig,
    key: undefined,
    version: undefined,
    search: { windowMs: 3200, cacheTTL: 0, keywordBlacklist: ['甲', '乙'], keywordWhitelist: ['乙'] },
  })
  expect(view.text()).toContain('本栏已生效')
  expect(view.get('.other-drafts').attributes('href')).toBe('/admin/sources')
  await go('sources')
  expect((view.get('[aria-label="main"]').element as HTMLInputElement).checked).toBe(false)
  expect(buttons('检查更新')[0].attributes()).toHaveProperty('disabled')
  await click('保存并生效')
  expect(writes()[1].headers.get('If-Match')).toBe('"2"')
  expect(writes()[1].body.value.search.cacheTTL).toBe(0)
  expect(buttons('重新确认')).toHaveLength(0)
})
test('积分规则撤销不写库，离开前提示，保存后解除提醒', async () => {
  const { view, fill, confirm, router, click, writes, session } = await adminPage('rules', (call) => {
    if (call.method === 'PUT')
      return response({ ...pointsConfig, ...call.body.value }, 200, '"2"', 'applied')
  })
  await fill('input', '0')
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  expect(event.defaultPrevented).toBe(true)
  confirm.mockReturnValueOnce(false)
  await router.push('/')
  expect(view.text()).toContain('每日签到')
  confirm.mockReturnValueOnce(false)
  await click('撤销修改')
  expect(view.get<HTMLInputElement>('input').element.value).toBe('0')
  await click('撤销修改')
  expect(writes()).toHaveLength(0)
  expect((view.get('input').element as HTMLInputElement).value).toBe('1')
  await click('恢复草稿')
  expect(view.get<HTMLInputElement>('input').element.value).toBe('0')
  expect(view.find('.restore-draft').exists()).toBe(false)
  await click('保存并生效')
  expect(writes()[0].body.value.rules).toEqual({ ...pointsConfig.rules, signin: 0 })
  expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true)
  await router.push('/')
  expect(view.text()).toBe('首页')
  expect(session.lastAdmin).toBe('/admin/rules')
})
test('缺少版本或权限时不发写请求，身份变化卸载整个管理工作区', async () => {
  let n = 0
  const { view, click, session, calls } = await adminPage('rules', (call) => {
    if (call.path.includes('points_config') && n++ === 0) return Response.json(pointsConfig)
    if (call.path.includes('points_config')) return response({ message: '权限已撤销' }, 403)
  })
  expect(view.text()).toContain('网络异常')
  await click('重试')
  expect(view.text()).toContain('权限已撤销')
  const before = calls.length
  session.user = user
  await flushPromises()
  expect(view.text()).toContain('没有管理权限')
  session.user = undefined
  await flushPromises()
  await click('管理员登录')
  expect(session.login).toBe(true)
  expect(calls).toHaveLength(before)
})
test('409 后读取新版本，比较两份输入后主动重试或放弃', async () => {
  let read = 0
  const { view, click, fill, writes } = await adminPage('rules', (call) => {
    if (call.method === 'PUT') return response({}, 409)
    if (call.path.includes('points_config'))
      return response(
        { ...pointsConfig, rules: { ...pointsConfig.rules, signin: ++read } },
        200,
        '"' + read + '"',
      )
  })
  await fill('input', '6')
  await click('保存并生效')
  expect(view.text()).toContain('版本冲突')
  expect(view.text()).toContain('本页输入')
  await view.get('dialog.compare input[value="mine"]').setValue()
  await click('应用选择')
  expect(writes()).toHaveLength(1)
  await click('保存并生效')
  expect(writes()[1].headers.get('If-Match')).toBe('"2"')
  await view.get('dialog.compare input[value="latest"]').setValue()
  await click('应用选择')
  expect((view.get('input').element as HTMLInputElement).value).toBe('3')
  await fill('input', '7')
  expect(view.text()).toContain('有未保存修改')
  expect(view.text()).not.toContain('修改已合并')
})
test('配置请求失败保留输入，忙碌时禁止切页，401 重新登录', async () => {
  let resolve!: (r: Response) => void
  const { view, click, fill, session, router } = await adminPage('rules')
  const fetchMock = vi.mocked(fetch)
  fetchMock.mockResolvedValueOnce(response({ message: '不可写' }, 503))
  await fill('input', '9')
  await click('保存并生效')
  expect(view.text()).toContain('不可写')
  expect((view.get('input').element as HTMLInputElement).value).toBe('9')
  fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)))
  await click('重新保存')
  await router.push('/admin/tools')
  expect(router.currentRoute.value.path).toBe('/admin/rules')
  resolve(response({}, 401))
  await flushPromises()
  expect(session.login).toBe(true)
})
test('审计按键重新查询并续页，明细显示前后值', async () => {
  const { view, click, fill, calls } = await adminPage('tools', (call) => {
    if (call.path.includes('audit'))
      return response({
        items: [
          {
            id: call.path,
            adminId: 'operator',
            reason: '变更',
            action: call.path.includes('cursor') ? 'customEvent' : 'saveConfig',
            before: { a: 1 },
            after: { a: 2 },
          },
        ],
        nextCursor: 'next',
      })
  })
  await click('改动记录')
  await fill('dialog .app-select', 'tool_config')
  await click('加载更多')
  expect(calls.at(-1)!.path).toBe('/admin/audit?key=tool_config&cursor=next')
  expect(view.text()).toContain('operator')
  expect(view.text()).toContain('customEvent')
  await click('关闭')
  expect(view.find('dialog').exists()).toBe(false)
})
test('分类调整与榜单分别提交，保留未保存分类和二期字段', async () => {
  const { go, view, click, fill, writes, confirm } = await adminPage('tools', (call) => {
    if (call.method === 'PUT') return response({ key: 'tool_config', ...call.body.value }, 200, '"next"')
  })
  await click('新增分类')
  await fill('input[aria-label="分类标识"]', 'art')
  await fill('input[aria-label="分类名称"]', '美术')
  await view.get('form').trigger('submit')
  expect(view.text()).toContain('art')
  await view.get('[aria-label="编辑 美术"]').trigger('click')
  await fill('[aria-label="分类名称（art）"]', '艺术')
  await view.get('[aria-label="完成编辑"]').trigger('click')
  await fill('.app-switch input', false)
  await click('投稿设置')
  await fill('input[type=number]', '8')
  await view.findAll('textarea')[1].setValue('example.org')
  await fill('textarea', 'a'.repeat(33))
  expect(view.text()).toContain('最多 32 字')
  await view.get('dialog form').trigger('submit')
  expect(view.find('dialog').exists()).toBe(true)
  await fill('textarea', '标签')
  await view.get('dialog form').trigger('submit')
  expect(writes()).toHaveLength(0)
  await choose(view, 0, '序号 art')
  await go('rankings')
  await fill('.switch input', false)
  await click('保存并生效')
  expect(writes()[0].body.value.categories).toEqual(toolConfig.categories)
  await go('tools')
  await click('保存并生效')
  expect(writes()[1].body.value.githubBoards[0].enabled).toBe(false)
  expect(writes()[1].body.value).toMatchObject({
    dailySubmitLimit: 8,
    suggestedTags: ['标签'],
    urlBlacklist: ['example.org'],
  })
  expect(writes()[1].body.value.categories[0].label).toBe('艺术')
  confirm.mockReturnValueOnce(false)
  await view.get('.remove-category').trigger('click')
  await flushPromises()
  await view.get('.remove-category').trigger('click')
  await flushPromises()
  expect(view.findAll('.ordered-item')).toHaveLength(1)
})

test('切换管理栏目保留未添加的频道与分类，清空频道标识仍可重新输入', async () => {
  const { view, go, click, fill, writes } = await adminPage('sources')
  await click('＋ 新增频道')
  const channel = '[aria-label="频道标识"]'
  const category = '[aria-label="分类标识"]'
  await fill(channel, 'first')
  await fill(channel, '')
  await fill(channel, 'sample')
  await go('tools')
  await click('新增分类')
  await fill(category, 'demo')
  await go('sources')
  expect((view.get(channel).element as HTMLInputElement).value).toBe('sample')
  await go('tools')
  expect((view.get(category).element as HTMLInputElement).value).toBe('demo')
  expect(writes()).toHaveLength(0)
})

test('保存搜索行为后，尚未添加的频道仍提示有草稿且离开需确认', async () => {
  const { view, go, click, fill, router, confirm, writes } = await adminPage('sources')
  await click('＋ 新增频道')
  await fill('[aria-label="频道标识"]', 'unpublished')
  await go('search')
  await fill('input[type=number]', '3200')
  await click('保存并生效')
  expect(writes()).toHaveLength(1)
  expect(JSON.stringify(writes()[0].body)).not.toContain('unpublished')
  expect(view.get('.other-drafts').attributes('href')).toBe('/admin/sources')
  confirm.mockReturnValueOnce(false)
  await router.push('/')
  expect(router.currentRoute.value.path).toBe('/admin/search')
})
