// @vitest-environment jsdom
import { choose } from '../fields'
import { test, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { setupWeb } from '../setup'
import { user } from '../fixtures/portal'
import { searchConfig, pointsConfig, toolConfig } from '../fixtures/admin'
import { adminPage, response } from '../mocks/admin'
setupWeb()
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
  await click('撤销修改')
  expect(writes()).toHaveLength(0)
  expect((view.get('input').element as HTMLInputElement).value).toBe('1')
  await fill('input', '0')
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
  await click('保留本页输入')
  expect(writes()).toHaveLength(1)
  await click('保存并生效')
  expect(writes()[1].headers.get('If-Match')).toBe('"2"')
  await click('载入最新')
  expect((view.get('input').element as HTMLInputElement).value).toBe('3')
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
  await click('保存并生效')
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
  await fill('[aria-label="名称 art"]', '艺术')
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
