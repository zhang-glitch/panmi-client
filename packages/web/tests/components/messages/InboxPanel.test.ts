// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { test, expect } from 'vitest'
import { useSessionStore } from '@/stores/session'
import InboxPanel from '@/components/messages/InboxPanel.vue'
import { user } from '../../fixtures/portal'
import { mockHttp } from '../../mocks/http'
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
  reply({ items: [note] })
  await view.get('button').trigger('click')
  await flushPromises()
  expect(view.get('h3').text()).toBe('公告')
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
  await view.get('.inbox > button').trigger('click')
  await flushPromises()
  expect(request(1).path).toBe('/api/messages?cursor=more')
  const details = view.get('details')
  reply({ message: '失败' }, 503)
  await toggle(details.element)
  expect(view.get('summary').text()).toContain('●')
  expect(view.get('[role=alert]').text()).toBe('失败')
  reply({})
  await toggle(details.element)
  await toggle(details.element)
  expect(request(3)).toMatchObject({ path: '/api/messages/n%2F1/read', method: 'PUT' })
  expect(view.get('summary').text()).not.toContain('●')
  reply({})
  await view.get('.link').trigger('click')
  await flushPromises()
  expect(request(4)).toMatchObject({ path: '/api/messages/read-all', body: { snapshot: 'first' } })
  expect(view.text()).not.toContain('●')
  expect(view.emitted('refresh')).toHaveLength(2)
})
