// @vitest-environment jsdom
import { test, expect, vi } from 'vitest'
import { setupWeb } from '../setup'
import { adminPage, response } from '../mocks/admin'
setupWeb()

test.each([true, false])('限流配置 409 后按对象合并，只有同一项冲突才需选择（%s）', async (overlap) => {
  const search = 'GET /api/search'
  const config = {
    key: 'rate_limit_config',
    total: { id: 'global', name: '累计', guest: 240, user: 480 },
    routes: [{ id: search, group: '搜索', name: '资源搜索', guest: 15, user: 30 }],
    overrides: {},
    dynamicKeyFailuresPerIp: 8,
    defaultDynamicKeyFailuresPerIp: 8,
  }
  let version = 1
  const { view, click, fill, writes, buttons } = await adminPage('limits', (call) => {
    if (!call.path.endsWith('rate_limit_config')) return
    if (call.method === 'PUT' && version++ === 1) return response({}, 409)
    const remote = {
      overrides: { global: { guest: 220, user: 390 }, [search]: { guest: overlap ? 8 : 15, user: 48 } },
      dynamicKeyFailuresPerIp: 4,
    }
    return response(
      { ...config, ...(version === 1 ? {} : remote), ...call.body?.value },
      200,
      '"' + version + '"',
    )
  })
  await fill('[aria-label="资源搜索 · 游客 IP"]', '9')
  if (overlap) await fill('#key-failures', '6')
  await click('保存并生效')
  if (overlap) {
    expect(buttons('应用选择')[0].attributes()).toHaveProperty('disabled')
    await view.get('dialog.compare .close').trigger('click')
    expect(buttons('保存并生效')).toHaveLength(0)
    expect(view.get('#key-failures').attributes()).toHaveProperty('readonly')
    expect(view.get('[aria-label="资源搜索 · 游客 IP"]').attributes()).toHaveProperty('readonly')
    expect(view.get('.config-fields').attributes()).not.toHaveProperty('disabled')
    await fill('input[type=search]', 'zzzz')
    expect(view.text()).toContain('没有符合条件的接口')
    await click('清除筛选')
    await click('处理版本冲突（2）')
    await click('全部用本页输入')
    await click('全部用最新配置')
    await view.get('[aria-label="资源搜索 · 游客 IP · 本页输入"]').setValue()
    await view.get('dialog.compare').trigger('cancel')
    await click('处理版本冲突（2）')
    expect(view.text()).toContain('已选择 2 / 2 项')
    await view.get('dialog.compare footer .quiet').trigger('click')
    expect(view.find('dialog.compare').exists()).toBe(false)
    await click('处理版本冲突（2）')
    await click('应用选择')
  }
  expect(view.find('dialog.compare').exists()).toBe(false)
  expect(view.text()).toContain('修改已合并')
  expect(writes()).toHaveLength(1)
  await click('保存并生效')
  expect(writes()[1].headers.get('If-Match')).toBe('"2"')
  expect(writes()[1].body.value).toEqual({
    overrides: { global: { guest: 220, user: 390 }, [search]: { guest: 9, user: 48 } },
    dynamicKeyFailuresPerIp: 4,
  })
})

test('游客低额度需确认，扫码独立额度可见，保存失败后仍可定位新错误', async () => {
  const config = {
    key: 'rate_limit_config',
    total: { id: 'global', name: '全部接口合计', guest: 240, user: 480 },
    routes: [
      { id: 'GET /api/me', group: '登录', name: '当前用户', guest: 120, user: 180, loginRecovery: true },
      { id: 'GET /api/search', group: '搜索', name: '搜索资源', guest: 15, user: 30 },
    ],
    overrides: {},
  }
  let failed = false
  const { view, fill, click, confirm, writes } = await adminPage('limits', (call) => {
    if (call.method === 'PUT' && !failed) {
      failed = true
      return response({ message: '保存失败' }, 503)
    }
    return response({ ...config, ...call.body?.value })
  })
  await fill('[aria-label="全部接口合计 · 游客 IP"]', '1')
  expect(view.text()).toContain('游客总额度较低')
  expect(view.text()).toContain('实际最多 60')
  confirm.mockReturnValueOnce(false)
  await click('保存并生效')
  expect(writes()).toHaveLength(0)
  await click('保存并生效')
  expect(view.get('.el-message--error').text()).toBe('保存失败')
  const input = '[aria-label="搜索资源 · 游客 IP"]'
  await fill(input, '0')
  await click('登录')
  await vi.waitFor(() => expect(view.find('.el-message--error').exists()).toBe(false))
  expect(view.get('.admin-save [role=alert]').text()).toContain('搜索资源')
  await click('定位问题')
  await fill(input, '20')
  await click('保存并生效')
  expect(writes()[1].body.value.overrides.global.guest).toBe(1)
  await fill(input, '21')
  await click('保存并生效')
  expect(confirm).toHaveBeenCalledTimes(3)
})

test('单 IP 动态密钥失败限额独立编辑、校验、撤销、保存和恢复', async () => {
  const config = {
    key: 'rate_limit_config',
    total: { id: 'global', name: '全部接口合计', guest: 240, user: 480 },
    routes: [],
    overrides: {},
    defaultDynamicKeyFailuresPerIp: 8,
    dynamicKeyFailuresPerIp: 8,
  }
  const { view, fill, click, buttons, writes } = await adminPage('limits', (call) =>
    response({ ...config, ...call.body?.value }),
  )
  const selector = '#key-failures'
  const read = () => (view.get(selector).element as HTMLInputElement).value
  expect(read()).toBe('8')
  for (const invalid of ['', '0', '1.5', '10001']) {
    await fill(selector, invalid)
    expect(view.get(selector).attributes('aria-invalid')).toBe('true')
    expect(buttons('保存并生效')[0].attributes()).toHaveProperty('disabled')
  }
  await click('定位问题')
  await click('撤销修改')
  expect(read()).toBe('8')
  await fill(selector, '6')
  await click('恢复默认')
  expect(buttons('保存并生效')).toHaveLength(0)
  await fill(selector, '4')
  await click('保存并生效')
  expect(writes()[0].body.value).toEqual({ overrides: {}, dynamicKeyFailuresPerIp: 4 })
  await click('全部恢复默认')
  expect(read()).toBe('8')
  await click('保存并生效')
  expect(writes()[1].body.value.dynamicKeyFailuresPerIp).toBe(8)
})

test('限流按来源编辑，跨栏目保留草稿，筛选不能掩盖无效值，提交仅含覆盖项', async () => {
  const config = {
    key: 'rate_limit_config',
    total: { id: 'global', name: '全部接口合计', guest: 240, user: 480 },
    routes: [
      { id: 'GET /api/search', group: '搜索与资源', name: '资源搜索', guest: 15, user: 30 },
      {
        id: 'POST /api/admin/github/preview',
        group: '管理后台',
        name: '榜单试查',
        guest: 10,
        user: 20,
        note: '额外限制',
      },
    ],
    overrides: {},
  }
  const { view, click, fill, go, buttons, confirm, writes } = await adminPage('limits', (call) => {
    if (call.path.endsWith('rate_limit_config')) return response({ ...config, ...call.body?.value })
  })
  const guest = '[aria-label="资源搜索 · 游客 IP"]'
  const total = '[aria-label="全部接口合计 · 普通用户 ID"]'
  await click('仅看自定义 (0)')
  expect(view.text()).toContain('所有接口均使用默认频率')
  await click('清除筛选')
  await fill('input[type=search]', 'abc')
  expect(view.text()).toContain('没有符合条件的接口')
  await click('清除筛选')
  await fill(guest, '')
  await click('管理后台')
  expect(buttons('保存并生效')[0].attributes()).toHaveProperty('disabled')
  await click('定位问题')
  expect(view.get(guest).isVisible()).toBe(true)
  for (const v of ['0', '10001', '1.5']) {
    await fill(guest, v)
    expect(view.get(guest).attributes('aria-invalid')).toBe('true')
  }
  await fill(guest, '15')
  expect(buttons('保存并生效')).toHaveLength(0)
  await fill(guest, '8')
  await fill(total, '5')
  expect(view.text()).toContain('普通用户总额度较低')
  expect(view.text()).toContain('管理员和超级管理员登录后免限流')
  confirm.mockReturnValueOnce(false)
  await click('保存并生效')
  expect(writes()).toHaveLength(0)
  await fill(total, '25')
  expect(view.text()).toContain('实际最多 25')
  await go('rules')
  await go('limits')
  await click('仅看自定义 (1)')
  expect((view.get(guest).element as HTMLInputElement).value).toBe('8')
  await click('保存并生效')
  expect(writes()[0].body.value).toEqual({
    overrides: { global: { guest: 240, user: 25 }, 'GET /api/search': { guest: 8, user: 30 } },
  })
  await fill(guest, '15')
  await click('清除筛选')
  await fill(guest, '8')
  expect(buttons('保存并生效')).toHaveLength(0)
  await click('恢复默认', 1)
  confirm.mockReturnValueOnce(false)
  await click('全部恢复默认')
  expect(view.text()).toContain('实际最多 25')
  await click('全部恢复默认')
  await click('保存并生效')
  expect(writes()[1].body.value).toEqual({ overrides: {} })
})

test('分页保留修改，定位问题能回到隐藏的规则和全局输入', async () => {
  const routes = Array.from({ length: 12 }, (_, i) => ({
    id: 'GET /api/item/' + i,
    name: '项目' + i,
    group: '测试分组',
    guest: 30,
    user: 60,
  }))
  const { view, click, fill } = await adminPage('limits', () =>
    response({
      key: 'rate_limit_config',
      total: { id: 'global', name: '累计', guest: 240, user: 480 },
      routes,
      overrides: {},
    }),
  )
  const last = '[aria-label="项目11 · 游客 IP"]'
  await click('下一页')
  await view.get(last).trigger('focusin')
  await fill(last, '-1')
  await view.get(last).trigger('focusout')
  await click('上一页')
  expect(view.find(last).exists()).toBe(false)
  expect(view.findAll('[data-rule]')).toHaveLength(10)
  await click('定位问题')
  expect(view.get('.pages span').text()).toBe('2 / 2 页')
  expect(view.get(last).isVisible()).toBe(true)
  expect(view.findAll('[data-rule]')).toHaveLength(2)
  await fill(last, '8')
  await fill('[aria-label="累计 · 游客 IP"]', '0')
  await click('定位问题')
  expect(view.text()).toContain('累计 请填写')
})
