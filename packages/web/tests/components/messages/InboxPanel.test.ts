// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { test, expect } from 'vitest'
import { useSessionStore } from '@/stores/session'
import InboxPanel from '@/modules/messages/InboxPanel.vue'
import { user } from '../../fixtures/portal'
import { mockHttp, pendingResponse } from '../../mocks/http'
import { setupWeb } from '../../setup'

setupWeb()
// 修改 open 属性本身会异步派发 toggle，等待原生事件，避免额外提交。
async function toggle(details: HTMLDetailsElement) {
  const event = new Promise<void>((resolve) =>
    details.addEventListener('toggle', () => resolve(), { once: true }),
  )
  details.open = !details.open
  await event
  await flushPromises()
}

const note = { id: 'n/1', title: '第一条', body: '正文' }
test('游客加载失败可重试，查看公告不发送已读请求', async () => {
  const { reply, fetchMock } = mockHttp()
  reply({ message: '加载异常' }, 503)
  const view = mount(InboxPanel)
  await flushPromises()
  expect(view.get('[role=alert]').text()).toBe('加载异常')
  reply({ items: [{ ...note, publishedAt: '2026-12-20T03:20:00Z' }] })
  await view.get('button').trigger('click')
  await flushPromises()
  expect(view.get('h3').text()).toBe('公告')
  expect(view.get('time').text()).toContain('11:20')
  await toggle(view.get('details').element)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
test('标记失败不改红点，成功后通知父组件，全部已读使用第一页快照', async () => {
  useSessionStore().user = user
  const { reply, request } = mockHttp()
  reply({ items: [note], snapshot: 'first', nextCursor: 'more' })
  const view = mount(InboxPanel)
  await flushPromises()
  reply({ items: [{ ...note, id: 'two' }], snapshot: 'second' })
  await view.get('.page-tail button').trigger('click')
  await flushPromises()
  expect(request(1).path).toBe('/api/messages?cursor=more')
  const details = view.get('details')
  reply({ message: '失败' }, 503)
  await toggle(details.element)
  expect(view.find('summary .unread-dot').exists()).toBe(true)
  expect(view.get('[role=alert]').text()).toBe('失败')
  reply({})
  await toggle(details.element)
  await toggle(details.element)
  expect(request(3)).toMatchObject({ path: '/api/messages/n%2F1/read', method: 'PUT' })
  expect(view.get('summary').find('.unread-dot').exists()).toBe(false)
  reply({})
  await view.get('.link').trigger('click')
  await flushPromises()
  expect(request(4)).toMatchObject({ path: '/api/messages/read-all', body: { snapshot: 'first' } })
  expect(view.find('.unread-dot').exists()).toBe(false)
  expect(view.emitted('refresh')).toHaveLength(3)
})
test('四类消息按业务导航，失效资源只显示结论，已读不重发', async () => {
  useSessionStore().user = user
  const { reply, request, fetchMock } = mockHttp()
  reply({
    items: ['tool', 'redeem', 'notice', 'report', 'report', 'report'].map((type, i) => ({
      ...note,
      id: String(i),
      type,
      read: true,
      targetId: i === 5 ? undefined : 'a/b',
    })),
  })
  const view = mount(InboxPanel, { global: { stubs: { RouterLink: true } } })
  await flushPromises()
  const details = view.findAll('details')
  for (const i of [0, 1, 2, 3, 4, 5]) {
    if (i === 3) reply({})
    if (i === 4) reply({}, 404)
    await toggle(details[i].element)
    expect(view.findAll('details[open]')).toHaveLength(1)
    expect(details[i].element.open).toBe(true)
  }
  expect(request(1).path).toBe('/api/resource/a%2Fb')
  expect(fetchMock).toHaveBeenCalledTimes(3)
  const links = view.findAll('router-link-stub')
  expect(links).toHaveLength(3)
  expect(links[0].attributes('to')).toContain('submissions')
  expect(links[1].attributes('to')).toContain('transactions')
  expect(details[4].text()).toContain('正文')
  for (const link of links) await link.trigger('click')
  expect(view.emitted('navigate')).toHaveLength(3)
})
test('失效消息允许刷新，权限失效回到登录', async () => {
  const session = useSessionStore()
  session.user = user
  const { reply } = mockHttp()
  reply({ items: [note] })
  const view = mount(InboxPanel)
  await flushPromises()
  reply({}, 404)
  await toggle(view.get('details').element)
  expect(view.text()).toContain('请刷新')
  reply({}, 401)
  await view.get('button').trigger('click')
  await flushPromises()
  expect(session.login).toBe(true)
})
test('空公告不出现私人操作，关闭后迟到的拒绝响应不能影响当前身份', async () => {
  const { reply, fetchMock } = mockHttp()
  reply({ items: [] })
  const guest = mount(InboxPanel)
  await flushPromises()
  expect(guest.text()).toContain('暂无公告')
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  const session = useSessionStore()
  session.user = user
  const view = mount(InboxPanel)
  view.unmount()
  slow.reply({}, 401)
  await flushPromises()
  expect(session.user).toEqual(user)
})
test.each([true, false])('跳转后已读响应只刷新原账户红点，同一身份 %s', async (same) => {
  const { reply, fetchMock } = mockHttp()
  const session = useSessionStore()
  session.user = user
  reply({ items: [note], snapshot: 'now' })
  const panel = mount(InboxPanel)
  await flushPromises()
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  await panel.get('.link').trigger('click')
  panel.unmount()
  if (!same) session.user = undefined
  slow.reply({})
  await flushPromises()
  expect(session.inboxRevision).toBe(same ? 1 : 0)
})

test('游客公告游标过期后重试首屏，不重复请求失效游标或刷新个人红点', async () => {
  const { reply, request } = mockHttp()
  reply({ items: [note], nextCursor: 'old' })
  const view = mount(InboxPanel)
  await flushPromises()
  reply({ code: 'CURSOR_INVALID' }, 400)
  await view.get('button').trigger('click')
  await flushPromises()
  expect(view.text()).toContain('公告已变化')
  expect(view.find('details').exists()).toBe(false)
  expect(view.emitted('refresh')).toBeUndefined()
  reply({ items: [{ ...note, title: '当前公告' }] })
  await view.get('button').trigger('click')
  await flushPromises()
  expect(request(1).path).toBe('/api/notices?cursor=old')
  expect(request(2).path).toBe('/api/notices')
  expect(view.text()).toContain('当前公告')
})

test('消息续页合并重复条目，重复游标停止翻页并允许从首页重试', async () => {
  const { reply, request } = mockHttp()
  reply({ items: [note], nextCursor: 'one' })
  const view = mount(InboxPanel)
  await flushPromises()
  reply({ items: [note, { ...note, id: '2' }], nextCursor: 'two' })
  await view.get('.page-tail button').trigger('click')
  await flushPromises()
  expect(view.findAll('details')).toHaveLength(2)
  reply({ items: [], nextCursor: 'one' })
  await view.get('.page-tail button').trigger('click')
  await flushPromises()
  expect(view.get('[role=alert]').text()).toContain('公告已变化')
  reply({ items: [note] })
  await view.get('.page-tail button').trigger('click')
  await flushPromises()
  expect(request(3).path).toBe('/api/notices')
  expect(view.findAll('details')).toHaveLength(1)
})

test('未读数为零时停止续查，切回全部消息仍能从原位置继续', async () => {
  useSessionStore().user = user
  const { reply, request, fetchMock } = mockHttp()
  reply({ items: [{ ...note, read: true }], nextCursor: 'older' })
  const view = mount(InboxPanel, { props: { unread: 0 } })
  await flushPromises()
  const filter = view.get('input[role="switch"]')
  await filter.setValue(true)
  await flushPromises()
  expect(view.text()).toContain('暂无未读消息')
  expect(view.find('.page-tail').exists()).toBe(false)
  expect(fetchMock).toHaveBeenCalledOnce()
  await filter.setValue(false)
  await flushPromises()
  reply({ items: [] })
  await view.get('.page-tail button').trigger('click')
  await flushPromises()
  expect(request(1).path).toBe('/api/messages?cursor=older')
})

test('仅看未读可继续翻页，打开消息后保留正文到收起', async () => {
  useSessionStore().user = user
  const { reply } = mockHttp()
  reply({ items: [{ ...note, read: true }], snapshot: 'first', nextCursor: 'more' })
  const view = mount(InboxPanel, { props: { unread: 1 } })
  await flushPromises()
  await view.get('input[role="switch"]').setValue(true)
  await flushPromises()
  expect(view.find('details').exists()).toBe(false)
  expect(view.text()).not.toContain('暂无未读消息')
  reply({
    items: [{ ...note, id: '2', type: 'notice', read: false, createdAt: '2026-12-20T08:10:00Z' }],
  })
  await view.get('.page-tail button').trigger('click')
  await flushPromises()
  expect(view.get('time').text()).toContain('16:10')
  expect(view.text()).toContain('系统公告')
  reply({})
  await toggle(view.get('details').element)
  expect(view.get('details').element.open).toBe(true)
  expect(view.find('.unread-dot').exists()).toBe(false)
  await toggle(view.get('details').element)
  expect(view.text()).toContain('暂无未读消息')
})

test('未读上限与标签切换，收起已读消息后焦点回到面板', async () => {
  useSessionStore().user = user
  const { reply } = mockHttp()
  reply({ items: [note] })
  const panel = document.createElement('div')
  panel.id = 'panel'
  panel.tabIndex = -1
  document.body.append(panel)
  const view = mount(InboxPanel, { props: { unread: 101 }, attachTo: panel })
  await flushPromises()
  expect(view.get('.count').text()).toBe('99+')
  await view.get('label').trigger('click')
  reply({})
  const row = view.get('details').element
  await toggle(row)
  view.get('summary').element.focus()
  await toggle(row)
  expect(view.find('details').exists()).toBe(false)
  expect(document.activeElement).toBe(panel)
  panel.remove()
})
test('公开公告收起时只展示日期，展开显示时间，未标时间不渲染时间标签', async () => {
  const { reply } = mockHttp()
  reply({
    items: [
      { ...note, publishedAt: '2026-12-20T03:20:00Z' },
      { ...note, id: 'other' },
    ],
  })
  const view = mount(InboxPanel, { props: { publicOnly: true } })
  await flushPromises()
  expect(view.findAll('time')).toHaveLength(1)
  expect(view.get('time').text()).not.toContain('11:20')
  await toggle(view.get('details').element)
  expect(view.get('time').text()).toContain('11:20')
  const panel = view.vm as unknown as { noteTime(item: typeof note): string }
  expect(panel.noteTime(note)).toBe('')
})
