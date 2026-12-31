// @vitest-environment jsdom
import * as confirmation from '@/components/useConfirm'
import { choose } from '../../fields'
import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, expect, test, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia } from 'pinia'
import AccountView from '@/views/portal/account/AccountView.vue'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
import { setupWeb, stubDialogs } from '../../setup'
import { mockHttp } from '../../mocks/http'
import { user, config } from '../../fixtures/portal'

setupWeb()
beforeEach(stubDialogs)
const balance = { balance: 0, signedToday: false }
async function start(tab = 'settings', guest = false, keyword?: string) {
  const pinia = createPinia()
  const session = useSessionStore(pinia)
  useSiteStore(pinia).config = { ...config, points: { signin: 2, toolApproved: 3, detailUnlockCost: 1 } }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/account', component: AccountView },
      { path: '/', component: AccountView },
      { path: '/tools', component: AccountView },
    ],
  })
  await router.push({ path: '/account', query: { tab, keyword } })
  const http = mockHttp()
  if (!guest) {
    session.user = user
    http.reply(balance)
    if (tab !== 'settings') http.reply({ items: [] })
  }
  const view = mount(AccountView, { global: { plugins: [pinia, router] } })
  await flushPromises()
  return { session, view, router, site: useSiteStore(pinia), ...http }
}

test.each(['匹配', '换人', '失败'])(
  '轻量复核切换账号后，仅个人中心按需取新头像（%s）',
  async (scenario) => {
    const { session, reply, request, view } = await start('settings', true)
    reply(
      { ...user, id: scenario === '换人' ? 'other' : user.id, avatar: 'img' },
      scenario === '失败' ? 503 : 200,
    )
    reply(balance)
    session.user = { ...user, avatar: null }
    await flushPromises()
    expect(request(0).path).toBe('/api/me')
    expect(view.find('.account-identity img').exists()).toBe(scenario === '匹配')
  },
)

test('游客登录、余额失败恢复、设置反馈、退出重试和身份清理', async () => {
  const confirm = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true)
  vi.spyOn(confirmation, 'useConfirm').mockReturnValue(confirm)
  const { session, view, reply, fetchMock } = await start('settings', true)
  expect(fetchMock).not.toHaveBeenCalled()
  await view.get('.login-account').trigger('click')
  expect(session.login).toBe(true)
  reply({ message: '余额不可用' }, 503)
  session.user = user
  await flushPromises()
  expect(view.find('.balance-issue').exists()).toBe(false)
  expect(view.get('.balance-value').text()).toBe('—')
  expect(view.get('.earn-actions button').text()).toContain('刷新积分')
  reply(balance)
  await view.get('.earn-actions button').trigger('click')
  await flushPromises()
  expect(view.get('.balance-value').text()).toBe('0')
  expect(view.get('.account-settings a').attributes('href')).toBe(config.site.feedbackTarget)
  const logout = view.get('.account-settings .sign-out')
  expect(view.get('.account-identity').text()).toContain(user.nickname)
  session.user = { ...user, avatar: 'data:image/jpeg;base64,AA==' }
  await logout.trigger('click')
  await flushPromises()
  expect(view.get('.account-identity img').attributes('src')).toBe(session.user.avatar)
  expect(confirm).toHaveBeenCalledOnce()
  reply({ message: '退出失败' }, 503)
  await logout.trigger('click')
  await flushPromises()
  expect(view.get('.account-settings [role=alert]').text()).toBe('退出失败')
  reply({})
  await logout.trigger('click')
  await flushPromises()
  expect(session.user).toBeUndefined()
  expect(view.find('.account-tabs').exists()).toBe(false)
})

test('签到显示服务端配置，更新余额与消息，今日已签不可再次提交', async () => {
  const { reply, view, request, session } = await start()
  await view.get('.balance-card .link').trigger('click')
  expect(view.get('dialog').element.open).toBe(true)
  await view.get('dialog .plain').trigger('click')
  expect(view.get('dialog').element.open).toBe(false)
  const sign = view.get('.earn-actions .primary')
  expect(sign.text()).toContain('+2')
  reply({})
  reply({ balance: 2, signedToday: true })
  await sign.trigger('click')
  await flushPromises()
  expect(request(1).path).toBe('/api/points/signin')
  expect(view.find('.earn-actions .primary').exists()).toBe(false)
  expect(view.get('.signed').text()).toContain('今日已签到')
  expect(session.inboxRevision).toBe(1)
  expect(view.get('.balance-value').text()).toBe('2')
})

test('兑换错误保留输入，成功刷新当前流水，支持零分和负数', async () => {
  const { view, reply, request } = await start('transactions')
  const dialog = view.get('dialog[aria-label=输入兑换码]')
  await view.get('.earn-actions .quiet').trigger('click')
  await dialog.get('button[type=button]').trigger('click')
  expect(dialog.attributes('open')).toBeUndefined()
  await view.get('.earn-actions .quiet').trigger('click')
  await dialog.get('input').setValue('  DEMO  ')
  reply({ code: 'CODE_INVALID', message: '已过期' }, 400)
  await dialog.get('form').trigger('submit')
  await flushPromises()
  expect(dialog.get('[role=alert]').text()).toBe('已过期')
  expect(dialog.get('input').element.value).toBe('DEMO')
  reply({ delta: 3 })
  reply({ balance: 3, signedToday: false })
  const entry = { createdAt: '2026-01-01T16:00:00Z', balance: 3 }
  reply({
    items: [
      { ...entry, id: '3', kind: 'redeem', delta: 3, note: '活动奖励' },
      { ...entry, id: '2', kind: 'signin', delta: 0, note: '2026-01-02' },
      { ...entry, id: '1', kind: 'unlock', delta: -1 },
    ],
  })
  await dialog.get('form').trigger('submit')
  await flushPromises()
  expect(view.get('.success-feedback').text()).toContain('兑换成功，+3 积分')
  expect(request(2).key).toBe(request(3).key)
  expect(request(4).path).toBe('/api/points/balance')
  expect(request(5).path).toBe('/api/points/transactions')
  expect(view.findAll('.account-row b').map((b) => b.text())).toEqual(['+3', '0', '-1'])
  expect(view.get('.account-row').text()).toContain('活动奖励')
  const signin = view.findAll('.transaction')[1]
  expect(signin.text()).not.toContain('2026-01-02')
  expect(signin.get('time').text()).toContain('00:00')
  expect(dialog.get('input').element.value).toBe('')
  expect(dialog.attributes('open')).toBeUndefined()
})

test('切换到已解锁默认页，搜索防抖，清除空结果，隐藏资源不可点击', async () => {
  const { view, router, reply, request } = await start()
  const row = { id: 'a/b', title: '已下架', available: false, unlockedAt: '2026-01-01T10:00:00Z' }
  reply({ items: [row] })
  await view.get('.account-tabs button').trigger('click')
  await flushPromises()
  expect(view.get('.account-row').text()).toContain('已不可用')
  expect(view.find('.account-row :is(button,a)').exists()).toBe(false)
  vi.useFakeTimers()
  const input = view.get('input[type=search]')
  const list = view.get('.record-list').element
  const scroll = vi.fn()
  list.scrollIntoView = scroll
  vi.spyOn(list, 'getBoundingClientRect').mockReturnValueOnce(new DOMRect(0, -320, 360, 900))
  reply({ items: [] })
  await input.setValue('a')
  await input.setValue('a+b')
  await vi.advanceTimersByTimeAsync(250)
  expect(request(2).path).toBe('/api/resources/unlocked?keyword=a%2Bb')
  expect(scroll).toHaveBeenCalledOnce()
  expect(router.currentRoute.value.query.keyword).toBe('a+b')
  expect(view.get('input[type=search]').element).toBe(input.element)
  await input.setValue('')
  expect(view.get('input[type=search]').element).toBe(input.element)
  await input.setValue('a+b')
  reply({ items: [{ ...row, available: true, type: 'a', source: '示例', title: '图' }] })
  await view.get('.record-footer button').trigger('click')
  await vi.advanceTimersByTimeAsync(250)
  expect(view.get('.account-row').text()).toContain('甲盘')
  const push = vi.spyOn(router, 'push').mockResolvedValue(undefined)
  await view.get('.account-row a').trigger('click')
  expect(push).toHaveBeenCalledWith('/resource/a%2Fb')
})

test.each(['settings', 'submissions'])(
  '从资源进入不额外显示返回按钮，在 %s 新投稿后读取最新列表',
  async (tab) => {
    history.replaceState({ back: '/resource/a' }, '')
    try {
      const { view, router, reply, session } = await start(tab)
      const direct = tab === 'settings'
      if (direct) session.user = { ...user, role: 'admin' }
      expect(view.text()).not.toContain('返回查看详情')
      await view.get('.reward button').trigger('click')
      await view
        .get('[aria-labelledby=submission-title] .buttonrow button[type=button]')
        .trigger('click')
      expect(view.find('[aria-labelledby=submission-title]').exists()).toBe(false)
      await view.get('.reward button').trigger('click')
      const form = view.get('[aria-labelledby=submission-title] form')
      await form.get('input').setValue('画板')
      await form.get('input[type=url]').setValue('https://example.test')
      await choose(form, 'pic')
      await form.get('textarea').setValue('绘画工具')
      reply({ id: 'item', status: direct ? 'approved' : 'pending', visible: direct })
      reply({ items: [] })
      await view.get('[aria-labelledby=submission-title] form').trigger('submit')
      await flushPromises()
      expect(session.catalogRevision).toBe(direct ? 1 : 0)
      expect(router.currentRoute.value.query.tab).toBe('submissions')
      expect(view.text()).toContain('还没有提交工具')
    } finally {
      history.replaceState(null, '')
    }
  },
)

test('收藏空态提供工具库入口，站点配置未加载时保留默认免责声明', async () => {
  const { view, site, router } = await start('favorites')
  expect(view.get('.record-footer a').attributes('href')).toBe('/tools')
  site.config = { ...config, tools: { ...config.tools, categories: [] } }
  await view.vm.$nextTick()
  expect(view.find('.earn-actions .reward').exists()).toBe(false)
  site.config = undefined
  await router.replace('/account?tab=settings')
  await flushPromises()
  expect(view.get('.account-settings details').text()).toContain('本站不存储文件')
  expect(view.find('.account-settings a').exists()).toBe(false)
  expect(view.find('.earn-actions .reward').exists()).toBe(false)
})

test('没有解锁记录时只给出搜索入口，不显示空列表筛选框', async () => {
  const { view } = await start('unlocked')
  expect(view.find('.unlocked-search').exists()).toBe(false)
  expect(view.get('.record-footer a').attributes('href')).toBe('/')
})

test('已解锁页恢复上一次搜索关键词并在请求中编码', async () => {
  const { view, request } = await start('unlocked', false, 'C++')
  expect(view.get('input[type=search]').attributes('aria-label')).toBe('搜索已解锁资源')
  expect(request(1).path).toBe('/api/resources/unlocked?keyword=C%2B%2B')
})

test('兑换中禁止 Esc 关闭，限额错误保留输入，修改兑换码清除错误', async () => {
  const { view, reply } = await start()
  await view.get('.earn-actions .quiet').trigger('click')
  const dialog = view.get('dialog[aria-label=输入兑换码]')
  const input = dialog.get('input')
  const event = new Event('cancel', { cancelable: true })
  dialog.element.dispatchEvent(event)
  expect(event.defaultPrevented).toBe(false)
  await input.setValue('DEMO')
  reply({ code: 'LIMIT_REACHED', message: '已达领取上限' }, 409)
  const submitted = dialog.get('form').trigger('submit')
  const cancel = new Event('cancel', { cancelable: true })
  dialog.element.dispatchEvent(cancel)
  expect(cancel.defaultPrevented).toBe(true)
  await submitted
  await flushPromises()
  expect(dialog.get('[role=alert]').text()).toContain('已达领取上限')
  await input.setValue('NEW')
  expect(dialog.find('[role=alert]').exists()).toBe(false)
})

test('身份识别期间隐藏访客入口，空昵称回退，取消兑换不写入，签到反馈自动清除', async () => {
  const { session, view, reply, fetchMock } = await start('settings', true)
  session.identifying = true
  await view.vm.$nextTick()
  expect(view.find('.guest-account .brand-loading').exists()).toBe(true)
  session.identifying = false
  reply(balance)
  session.user = { ...user, nickname: '' }
  await flushPromises()
  expect(view.text()).toContain('盘觅用户')
  const guide = view.get<HTMLDialogElement>('dialog[aria-label=如何赚积分]')
  guide.element.showModal()
  await guide.get('button.plain').trigger('click')
  expect(guide.element.open).toBe(false)
  await view.get('.earn-actions .quiet').trigger('click')
  const redeem = view.get<HTMLDialogElement>('dialog[aria-label=输入兑换码]')
  await redeem.get('.buttonrow button').trigger('click')
  expect(redeem.element.open).toBe(false)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  vi.useFakeTimers()
  reply({})
  reply({ ...balance, signedToday: true })
  await view.get('.earn-actions .primary').trigger('click')
  await flushPromises()
  expect(view.find('.success-feedback').exists()).toBe(true)
  await vi.advanceTimersByTimeAsync(2400)
  expect(view.find('.success-feedback').exists()).toBe(false)
})

test('兑换已到账但读余额失败，显示一条回执，刷新只读取余额', async () => {
  const { view, reply, request } = await start()
  await view.get('.earn-actions .quiet').trigger('click')
  const dialog = view.get('dialog[aria-label=输入兑换码]')
  await dialog.get('input').setValue('DEMO')
  reply({ delta: 3, balance: 3 })
  reply({ message: '服务暂时不可用' }, 503)
  await dialog.get('form').trigger('submit')
  await flushPromises()
  expect(view.find('.success-feedback').exists()).toBe(false)
  expect(view.get('.balance-issue .receipt').text()).toBe('兑换成功，+3 积分。')
  expect(view.get('.balance-issue').text()).toContain('余额刷新失败，请刷新积分，无需再次提交。')
  reply({ balance: 3, signedToday: false })
  await view.get('.earn-actions .quiet').trigger('click')
  await flushPromises()
  expect(request(3).method).toBe('GET')
  expect(view.get('.balance-value').text()).toBe('3')
})

test('保留未提交的兑换码时，签到失败和到账回执仍显示在积分卡', async () => {
  const { view, reply, request } = await start()
  const dialog = view.get('dialog[aria-label=输入兑换码]')
  await view.get('.earn-actions .quiet').trigger('click')
  await dialog.get('input').setValue('DRAFT')
  await dialog.get('.plain').trigger('click')
  const sign = view.get('.earn-actions .primary')
  reply({ message: '签到失败' }, 503)
  await sign.trigger('click')
  await flushPromises()
  expect(view.get('.balance-issue').text()).toBe('签到失败')
  expect(dialog.find('[role=alert]').exists()).toBe(false)
  reply({ balance: 2, signedToday: true })
  reply({}, 503)
  await sign.trigger('click')
  await flushPromises()
  expect(view.get('.balance-issue .receipt').text()).toBe('今日已签到。')
  expect(view.get('.balance-issue').text()).toContain('余额刷新失败')
  reply({ balance: 2, signedToday: true })
  await view.get('.earn-actions .quiet').trigger('click')
  await flushPromises()
  expect(request(4)).toMatchObject({ method: 'GET', path: '/api/points/balance' })
  await view.get('.earn-actions .quiet').trigger('click')
  expect(dialog.get('input').element.value).toBe('DRAFT')
})

test.each([
  ['ArrowRight', 'ArrowLeft'],
  ['ArrowDown', 'ArrowUp'],
])('个人中心方向键 %s 和 %s 在首尾切换，管理账号显示发布入口', async (next, previous) => {
  const { session, view, router, reply } = await start()
  session.user = { ...user, role: 'admin' }
  await flushPromises()
  expect(view.get('.earn-actions .reward').text()).toBe('发布工具')
  const tabs = view.findAll('.account-tab')
  reply({ items: [] })
  await tabs[4].trigger('keydown', { key: next })
  await flushPromises()
  expect(router.currentRoute.value.query.tab).toBe('unlocked')
  await tabs[0].trigger('keydown', { key: previous })
  await flushPromises()
  expect(router.currentRoute.value.query.tab).toBe('settings')
  expect(view.get('.account-tab[aria-pressed=true]').attributes('aria-label')).toBe('设置')
})
test('游客切换个人中心页签时没有内容面板，也不读取私有记录', async () => {
  const { router, view, fetchMock } = await start('settings', true)
  await router.push('/account?tab=favorites')
  expect(view.text()).toContain('登录查看个人中心')
  expect(fetchMock).not.toHaveBeenCalled()
})

test('手机个人中心从概览进入投稿，直达详情返回概览时不重复加载积分', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const { router, view, fetchMock, reply } = await start('settings')
  await view.get('[aria-label="返回个人中心"]').trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.fullPath).toBe('/account')
  expect(view.get('.profile-points').text()).toContain('积分')
  await view.get('.profile-points').trigger('click')
  expect(view.get('dialog[open]').attributes('aria-label')).toBe('如何赚积分')
  await view.get('dialog[open] .plain').trigger('click')
  await view.get('.account-tab').trigger('keydown', { key: 'ArrowDown' })
  expect(router.currentRoute.value.fullPath).toBe('/account')
  expect(fetchMock).toHaveBeenCalledTimes(1)
  reply({ items: [] })
  await view.get('[aria-label="我提交的工具"]').trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.query.tab).toBe('submissions')
  expect(view.get('.account-heading .link').text()).toBe('投稿')
  await view.get('.account-heading .link').trigger('click')
  expect(view.findComponent({ name: 'SubmissionDialog' }).exists()).toBe(true)
  const state = history.state
  try {
    history.replaceState({ back: '/account' }, '')
    const back = vi.spyOn(router, 'back')
    await view.get('[aria-label="返回个人中心"]').trigger('click')
    expect(back).toHaveBeenCalledOnce()
  } finally {
    history.replaceState(state, '')
  }
})

test('手机概览余额失败可重试，已签到不可重复操作，收藏和投稿页保留对应入口', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const { session, router, view, reply } = await start('', true)
  reply({ message: '余额不可用' }, 503)
  session.user = { ...user, role: 'admin', avatar: 'reader.png' }
  await flushPromises()
  expect(view.get('.profile-points .balance-value').text()).toBe('—')
  expect(view.find('.balance-issue').exists()).toBe(false)
  reply({ balance: 3, signedToday: true })
  await view.get('.earn-actions .quiet').trigger('click')
  await flushPromises()
  expect(view.get('.signed').text()).toContain('今日已签到')
  expect(view.find('.profile-sign').exists()).toBe(false)
  reply({ items: [] })
  await router.push('/account?tab=favorites')
  await flushPromises()
  expect(view.get('.account-heading a').attributes('href')).toBe('/tools')
  reply({ items: [] })
  await router.push('/account?tab=submissions')
  await flushPromises()
  expect(view.get('.account-heading .link').text()).toBe('发布')
})
