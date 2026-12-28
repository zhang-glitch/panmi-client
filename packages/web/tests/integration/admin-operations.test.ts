// @vitest-environment jsdom
import AppDatePicker from '@/components/AppDatePicker.vue'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import { test, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { setupWeb } from '../setup'
import { adminPage, response } from '../mocks/admin'
import { pendingResponse } from '../mocks/http'
import { gift } from '../fixtures/admin'
setupWeb()
test('只有超级管理员可授予或撤销正常账号权限，提交前核对 ID 和原因', async () => {
  let role = 'user'
  const { view, session, fill, writes } = await adminPage('users', (call) => {
    if (call.method === 'PUT') {
      role = call.body.role
      return response({})
    }
    if (call.path.includes('/users'))
      return response({
        items: [
          { id: 'root', nickname: '站长', status: 'active', role: 'super_admin', balance: 0 },
          { id: 'blocked', nickname: '受限', status: 'banned', role: 'user', balance: 0 },
          { id: 'uid', nickname: '成员', status: 'active', role, balance: 0 },
        ],
      })
  })
  const menu = (name: string) => view.findAll('[role=menuitem]').filter((item) => item.text() === name)
  expect(menu('授予管理员')).toHaveLength(0)
  session.user!.role = 'super_admin'
  await flushPromises()
  for (const [label, expected] of [
    ['授予管理员', 'admin'],
    ['撤销管理员', 'user'],
  ]) {
    expect(menu(label)).toHaveLength(1)
    await menu(label)[0].trigger('click')
    await flushPromises()
    expect(view.get('dialog').text()).toContain('用户 ID · uid')
    expect(view.get('dialog .primary').attributes('disabled')).toBeDefined()
    await fill('textarea', '  交接  ')
    await view.get('dialog form').trigger('submit')
    await flushPromises()
    expect(writes().at(-1)).toMatchObject({
      path: '/admin/users/uid/role',
      method: 'PUT',
      body: { role: expected, reason: '交接' },
    })
    expect(view.text()).toContain('需重新登录')
  }
})
test('同一原因和金额的调分重试带原键，改金额与身份动作分别处理', async () => {
  let attempts = 0
  const { click, view, fill, writes, confirm, calls } = await adminPage('users', (call) => {
    if (call.method === 'POST') {
      attempts++
      if (attempts === 1) return response({ message: '断开' }, 502)
      if (attempts === 2) return response({ code: 'IDEMPOTENCY_CONFLICT' }, 409)
      return response({ balance: 5 })
    }
    if (call.path.includes('/users'))
      return response({
        items: [
          { id: 'id/a', nickname: '测试人', status: 'active', role: 'user', balance: 3 },
          { id: 'b', nickname: '乙', role: 'user', status: 'banned', balance: 0 },
        ],
      })
  })
  await fill('input', '测试人')
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(calls.at(-1)?.path).toContain('keyword=')
  await click('调整积分')
  await fill('textarea', '纠正')
  expect(view.get('#zero-change').text()).toContain('不能为 0')
  await fill('dialog input', String(Number.MAX_SAFE_INTEGER))
  expect(view.get('#balance-limit').text()).toContain('调整后余额超过上限')
  expect(view.get('dialog .primary').attributes('disabled')).toBeDefined()
  await fill('dialog input', '-5')
  expect(view.text()).toContain('→ -2')
  await fill('textarea', '纠正')
  await fill('dialog input', '2')
  const submit = async () => {
    await view.get('dialog form').trigger('submit')
    await flushPromises()
  }
  confirm.mockReturnValueOnce(false)
  await submit()
  expect(writes()).toHaveLength(0)
  await submit()
  expect(view.text()).toContain('断开')
  await submit()
  await submit()
  const keys = writes().map((x) => x.headers.get('Idempotency-Key'))
  expect(keys[0]).toBeTruthy()
  expect(keys[0]).toBe(keys[1])
  expect(keys[1]).not.toBe(keys[2])
  expect(writes()[0].path).toContain('id%2Fa')
  expect(view.text()).toContain('交易后余额 5')
  view.getComponent(SuccessFeedback).vm.$emit('update:modelValue', '')
  await flushPromises()
  expect(view.find('.success-feedback').exists()).toBe(false)
  await view
    .findAll('[role=menuitem]')
    .find((item) => item.text() === '封禁')!
    .trigger('click')
  await flushPromises()
  await fill('textarea', '违规')
  await submit()
  expect(writes()[3].body.status).toBe('banned')
  await view
    .findAll('[role=menuitem]')
    .find((item) => item.text() === '解封')!
    .trigger('click')
  await flushPromises()
  await fill('textarea', '复核通过')
  await submit()
  expect(writes()[4].body.status).toBe('active')
  await click('调整积分')
  await fill('textarea', '修改中')
  confirm.mockReturnValueOnce(false)
  await view.get('dialog').trigger('cancel')
  expect(view.find('dialog').exists()).toBe(true)
  await click('关闭')
  expect(view.find('dialog').exists()).toBe(false)
})
test('创建码的截止日、明码隔离和重放掩码，停用与领取记录按 ID 操作', async () => {
  let issued = 0
  const { view, click, fill, confirm, writes } = await adminPage('codes', (call) => {
    if (call.method === 'POST')
      return response(issued++ ? gift : { ...gift, canReveal: false, code: 'ONCE-123' })
    if (call.path.includes('/records'))
      return response({
        items: [
          { userId: 'id', nickname: '领取人', points: 5, createdAt: '2026-02-01T02:00:00Z' },
          { userId: 'old', nickname: '历史记录', points: 1 },
        ],
      })
    if (call.path.includes('redeem-codes')) return response({ items: [gift] })
  })
  await click('＋ 创建兑换码')
  const initialCode = view.get<HTMLInputElement>('dialog input').element.value
  expect(initialCode).toMatch(/^[A-Z0-9-]{22}$/)
  const picker = view.getComponent(AppDatePicker)
  expect(picker.props('disabledDate')!(new Date(2001, 1, 1))).toBe(true)
  expect(picker.props('disabledDate')!(new Date(2099, 1, 1))).toBe(false)
  await picker.setValue('2001-02-01')
  const submit = async () => {
    await view.get('form').trigger('submit')
    await flushPromises()
  }
  await submit()
  expect(view.get('dialog .input-problem').text()).toContain('请选择今天')
  expect(picker.get('input').attributes('aria-invalid')).toBe('true')
  expect(writes()).toHaveLength(0)
  await view.getComponent(AppDatePicker).setValue('2099-02-01')
  expect(picker.find('.input-problem').exists()).toBe(false)
  expect(picker.get('input').attributes('aria-invalid')).toBeUndefined()
  vi.mocked(fetch).mockResolvedValueOnce(response({ message: '创建失败' }, 503))
  await submit()
  expect(view.get('dialog [role=alert]').text()).toContain('创建失败')
  expect(view.get<HTMLInputElement>('dialog input').element.value).toBe(initialCode)
  expect(picker.find('.input-problem').exists()).toBe(false)
  await fill('dialog input', 'once-123')
  const numbers = view.findAll('dialog input[type=number]')
  await numbers[0].setValue(5)
  await numbers[1].setValue(3)
  await submit()
  expect(writes()[0].body).toEqual({
    type: 'limited',
    code: 'ONCE-123',
    points: 5,
    maxUses: 3,
    perUser: 3,
    expiresAt: new Date(gift.expiresAt).toISOString(),
  })
  expect(view.get('output').text()).toBe('ONCE-123')
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await click('复制兑换码')
  expect(writeText).toHaveBeenCalledWith('ONCE-123')
  expect(view.text()).toContain('已复制')
  await click('关闭')
  expect(view.text()).not.toContain('ONCE-123')
  await click('＋ 创建兑换码')
  expect(view.get<HTMLInputElement>('dialog input').element.value).not.toBe(initialCode)
  await fill('dialog input', '')
  await view.getComponent(AppDatePicker).setValue('2099-02-01')
  await submit()
  expect(writes()[1].body).toMatchObject({ type: 'limited', perUser: 0, maxUses: 0 })
  expect(writes()[1].body).not.toHaveProperty('code')
  expect(view.text()).toContain('可在列表中再次复制')
  expect(view.find('output').exists()).toBe(false)
  await click('关闭')
  await click('领取记录')
  expect(view.text()).toContain('领取人')
  expect(view.get('.redemption').text()).toContain('10:00')
  await click('关闭')
  confirm.mockReturnValueOnce(false)
  await click('停用')
  expect(writes()).toHaveLength(2)
  vi.mocked(fetch).mockResolvedValueOnce(response({ message: '停用失败' }, 503))
  await click('停用')
  expect(view.get('.el-message--error').text()).toBe('停用失败')
  await click('停用')
  expect(writes().at(-1)?.path).toBe('/admin/redeem-codes/gift/disable')
  view.getComponent(SuccessFeedback).vm.$emit('update:modelValue', '')
  await flushPromises()
  expect(view.find('.success-feedback').exists()).toBe(false)
})

test('管理员一键复制，编辑除码值外的全部字段，历史码仍能查记录', async () => {
  const { view, click, writes } = await adminPage('codes', (call) => {
    if (call.path.endsWith('/reveal')) return response({ code: 'GIFT-123' })
    if (call.path.includes('redeem-codes'))
      return response({
        items: [
          { ...gift, used: 1 },
          { ...gift, id: 'old', canReveal: false, disabled: true, used: 0 },
        ],
      })
  })
  expect(view.text()).toContain('历史码未保存完整码值')
  expect(writes()).toHaveLength(0)
  vi.mocked(fetch).mockResolvedValueOnce(response({ message: '读取失败' }, 503))
  await click('复制码值')
  expect(view.get('.el-message--error').text()).toBe('读取失败')
  const writeText = vi
    .fn()
    .mockRejectedValueOnce(Error())
    .mockRejectedValueOnce(Error())
    .mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await click('复制码值')
  expect(writes()[0]).toMatchObject({ method: 'POST', path: '/admin/redeem-codes/gift/reveal' })
  expect(view.get('output').text()).toBe('GIFT-123')
  await click('复制兑换码')
  expect(view.text()).toContain('手动复制')
  await click('复制兑换码')
  expect(writeText).toHaveBeenCalledWith('GIFT-123')
  await click('关闭')
  expect(view.text()).not.toContain('GIFT-123')
  await click('编辑', 1)
  expect(view.get('dialog').text()).toContain('重新启用')
  await click('取消')
  await click('编辑')
  expect(view.get('dialog').text()).toContain('码值创建后不可修改')
  expect(view.get('dialog').text()).toContain('仅对之后的领取生效')
  const picker = view.getComponent(AppDatePicker)
  expect(picker.props('disabledDate')!(new Date(2001, 1, 1))).toBe(true)
  expect(picker.props('disabledDate')!(new Date(2099, 1, 1))).toBe(false)
  await picker.setValue('2001-02-01')
  await view.get('dialog form').trigger('submit')
  await flushPromises()
  expect(view.get('dialog').text()).toContain('请选择今天或之后的日期')
  expect(writes()).toHaveLength(1)
  await picker.setValue('2099-02-01')
  await view.get('dialog input[type=number]').setValue(8)
  vi.mocked(fetch).mockResolvedValueOnce(response({ message: '保存失败' }, 503))
  await view.get('dialog form').trigger('submit')
  await flushPromises()
  expect(view.get('dialog').text()).toContain('保存失败')
  await view.get('dialog form').trigger('submit')
  await flushPromises()
  expect(writes()[1]).toMatchObject({
    method: 'PUT',
    path: '/admin/redeem-codes/gift',
    body: {
      type: 'single',
      points: 8,
      maxUses: 1,
      perUser: 1,
      expiresAt: '2099-02-01T16:00:00.000Z',
    },
  })
  expect(view.find('dialog').exists()).toBe(false)
  // 再改为限量多次，验证已领取次数提示与上限字段。
  await click('编辑')
  expect(view.get('dialog .used-note').text()).toContain('已领取 1 次')
  const numbers = view.findAll('dialog input[type=number]')
  await numbers[1].setValue(3)
  await view.get('dialog form').trigger('submit')
  await flushPromises()
  expect(writes()[2].body).toMatchObject({ type: 'limited', maxUses: 3, perUser: 3 })
  expect(view.find('dialog').exists()).toBe(false)
  // 未领取过的码切到限量多次时不需要次数提示。
  await click('编辑', 1)
  expect(view.find('dialog .used-note').exists()).toBe(false)
  await click('取消')
  const rows = view.findAll('.code-card')
  expect(rows[0].text()).toContain('8 积分 / 次')
  expect(rows[0].text()).toContain('3 次')
  expect(rows[0].text()).toContain('1 / 3')
  expect(rows[1].text()).toContain('5 积分 / 次')
})

test('无昵称使用默认头像，复制 ID 失败可手动复制，空搜索能清除查询', async () => {
  const { view, fill, click, calls } = await adminPage('users', (c) =>
    c.path.includes('/users')
      ? response({
          items: c.path.includes('keyword')
            ? []
            : [{ id: 'unique', nickname: '', role: 'user', balance: 2, status: 'active' }],
        })
      : undefined,
  )
  const writeText = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  expect(view.get('.avatar').text()).toBe('用')
  await view.get('.member-id').trigger('click')
  await flushPromises()
  expect(view.text()).toContain('请手动复制 unique')
  await view.get('.member-id').trigger('click')
  await flushPromises()
  expect(writeText).toHaveBeenCalledWith('unique')
  expect(view.text()).not.toContain('请手动复制')
  await fill('input', 'missing')
  await view.get('form').trigger('submit')
  await flushPromises()
  await click('查看全部用户')
  expect(calls.at(-1)?.path).not.toContain('keyword')
  expect(view.find('.member-id').exists()).toBe(true)
})

test('编辑期间有人领完最后一次，保存后显示服务端实际领取数与状态', async () => {
  const initial = { ...gift, used: 0, disabled: false }
  const { view, click, fill } = await adminPage('codes', (call) =>
    call.method === 'PUT'
      ? response({ ok: true, row: { ...initial, used: 1, points: 7 } })
      : response({ items: [initial] }),
  )
  await click('编辑')
  await fill('dialog input[type=number]', '7')
  await view.get('dialog form').trigger('submit')
  await flushPromises()
  expect(view.get('.code-card').text()).toContain('1 / 1')
  expect(view.get('.record-status').text()).toBe('已用尽')
})

test('列表直接复制，旧码保留个人限额，清空次数后可重复领取并重新启用', async () => {
  const old = { ...gift, disabled: true, type: 'limited', maxUses: 10, perUser: 2, used: 3 }
  const { view, click, writes, fill } = await adminPage('codes', (call) =>
    call.path.endsWith('/reveal') ? response({ code: 'SECRET' }) : response({ items: [old] }),
  )
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(Error())
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await click('复制码值')
  expect(view.find('dialog').exists()).toBe(false)
  expect(writeText).toHaveBeenCalledWith('SECRET')
  expect(view.text()).not.toContain('SECRET')
  await click('已复制')
  expect(view.text()).toContain('手动复制')
  await click('关闭')
  expect(view.text()).not.toContain('SECRET')
  await click('编辑')
  expect(view.text()).toContain('原码每人限领 2 次')
  await fill('dialog input[type=number]', '7')
  await view.get('dialog form').trigger('submit')
  await flushPromises()
  expect(writes().at(-1)?.body).toMatchObject({ points: 7, maxUses: 10, perUser: 2 })
  await click('编辑')
  await fill('[aria-label="重新启用"]', true)
  await view.findAll('dialog input[type=number]')[1].setValue('')
  await view.get('dialog form').trigger('submit')
  await flushPromises()
  expect(writes().at(-1)?.body).toMatchObject({ disabled: false, maxUses: 0, perUser: 0 })
  expect(view.text()).toContain('不限次数')
  expect(view.text()).toContain('可领取')
})

test.each(['复制码值', '编辑', '＋ 创建兑换码'])(
  '会话失效后忽略兑换码操作的迟到结果 · %s',
  async (action) => {
    const wait = pendingResponse()
    const { view, click, session, writes } = await adminPage('codes', (call) =>
      call.method === 'GET' ? response({ items: [gift] }) : wait.promise,
    )
    const writeText = vi.fn()
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await click(action)
    if (action !== '复制码值') {
      await view.getComponent(AppDatePicker).setValue('2099-03-01')
      await view.get('dialog form').trigger('submit')
      await flushPromises()
    }
    expect(writes()).toHaveLength(1)
    session.expire(false)
    await flushPromises()
    wait.reply({ ...gift, code: 'LATE' })
    await flushPromises()
    expect(writeText).not.toHaveBeenCalled()
    expect(view.find('dialog').exists()).toBe(false)
    expect(view.text()).not.toContain('LATE')
  },
)
