// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, test } from 'vitest'
import AccountView from '@/views/account/AccountView.vue'
import { useSessionStore } from '@/stores/session'
import { setupWeb } from '../../setup'
import { mockHttp } from '../../mocks/http'
import { user } from '../../fixtures/portal'

setupWeb()
test('游客可发起登录，余额可重试，兑换去空格，退出失败仍能再次退出', async () => {
  const { reply, request } = mockHttp()
  const session = useSessionStore()
  const view = mount(AccountView)
  await view.get('button').trigger('click')
  expect(session.login).toBe(true)
  reply({ message: '余额不可用' }, 503)
  session.user = user
  await flushPromises()
  expect(view.get('[role=status]').text()).toBe('余额不可用')
  reply({ balance: 0, signedToday: false })
  await view.get('button').trigger('click')
  await flushPromises()
  reply({})
  reply({ balance: 3, signedToday: false })
  await view.get('input').setValue('  DEMO  ')
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(request(2).body).toEqual({ code: 'DEMO' })
  expect(view.get('h3').text()).toContain('3')
  expect(view.get('input').element.value).toBe('')
  reply({ message: '退出失败' }, 503)
  await view.get('section > button:last-of-type').trigger('click')
  await flushPromises()
  expect(view.get('[role=status]').text()).toBe('退出失败')
  reply({})
  await view.get('section > button:last-of-type').trigger('click')
  await flushPromises()
  expect(session.user).toBeUndefined()
  expect(view.find('input').exists()).toBe(false)
})

test('签到后按服务端状态禁用按钮', async () => {
  const { reply, request } = mockHttp()
  useSessionStore().user = user
  reply({ balance: 0, signedToday: false })
  const view = mount(AccountView)
  await flushPromises()
  reply({})
  reply({ balance: 1, signedToday: true })
  await view.get('button.primary').trigger('click')
  await flushPromises()
  expect(request(1).path).toBe('/api/points/signin')
  expect(view.get('button.primary').attributes('disabled')).toBeDefined()
  expect(view.get('button.primary').text()).toBe('今日已签到')
})
