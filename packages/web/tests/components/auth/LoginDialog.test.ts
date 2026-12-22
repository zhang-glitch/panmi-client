// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'
// 样式由浏览器回归覆盖，jsdom 只验证弹窗行为。
vi.mock('element-plus/es/components/dialog/style/css', () => ({}))
import LoginDialog from '@/modules/auth/LoginDialog.vue'
import { useSessionStore } from '@/stores/session'
import { setupWeb } from '../../setup'
import { pendingResponse, mockHttp } from '../../mocks/http'

setupWeb()
test('二维码获取失败后重试，关闭弹窗同步会话状态', async () => {
  const session = useSessionStore()
  session.login = true
  const { reply } = mockHttp()
  reply({ message: '无法获取' }, 503)
  const view = mount(LoginDialog, {
    global: {
      stubs: {
        ElDialog: {
          template: '<section><slot/><button class="close" @click="$emit(\'close\')"/></section>',
        },
      },
    },
  })
  expect(view.text()).toContain('正在获取')
  await flushPromises()
  expect(view.text()).toContain('无法获取')
  reply({
    scene: 'test',
    qrUrl: '/qr.png',
    expiresAt: new Date(Date.now() + 60000).toISOString(),
    pollAfterMs: 1500,
  })
  await view.get('.login-retry .primary').trigger('click')
  await flushPromises()
  expect(view.get('img').attributes('src')).toBe('/qr.png')
  await view.get('img').trigger('error')
  expect(view.text()).toContain('二维码加载失败')
  expect(view.find('img').exists()).toBe(false)
  reply({
    scene: 'expired',
    qrUrl: '/old.png',
    expiresAt: new Date(0).toISOString(),
    pollAfterMs: 1500,
  })
  await view.get('.login-retry .primary').trigger('click')
  await flushPromises()
  expect(view.get('.login-code img').attributes('src')).toBe('/old.png')
  expect(view.get('.login-retry .primary').text()).toBe('刷新二维码')
  await view.get('.close').trigger('click')
  expect(session.login).toBe(false)
})

function mobileDialog(admin = false) {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  return mount(LoginDialog, {
    props: { admin },
    global: { stubs: { ElDialog: { template: '<section><slot/></section>' } } },
  })
}

test('移动管理端固定扫码，普通访客切换登录方式时取消二维码请求', async () => {
  const { fetchMock, request } = mockHttp()
  fetchMock.mockReturnValue(pendingResponse().promise)
  const view = mobileDialog(true)
  expect(view.find('.login-methods').exists()).toBe(false)
  expect(request(0).path).toBe('/api/auth/qrcode')
  await view.setProps({ admin: false })
  expect(request(0).signal?.aborted).toBe(true)
  await view.get('.login-methods button:first-child').trigger('click')
  await view.get('.login-methods button:last-child').trigger('click')
  expect(request(1).signal?.aborted).toBe(true)
  expect(view.find('input').exists()).toBe(true)
})

test('密钥无效、限流与重试，重复点击只提交一次', async () => {
  const { fetchMock, request, reply } = mockHttp()
  const session = useSessionStore()
  session.login = true
  const view = mobileDialog()
  expect(view.get('#key-guide').text()).toContain('我的')
  expect(view.get('#key-guide').text()).toContain('60 秒')
  expect(view.text()).not.toContain('管理员')
  expect(view.find('#key-help').exists()).toBe(false)
  const input = view.get('input')
  const submit = () => view.get('form').trigger('submit')
  await input.setValue('abc')
  await submit()
  expect(view.text()).toContain('请输入 6 位')
  expect(fetchMock).not.toHaveBeenCalled()
  reply({ message: '密钥失效' }, 401)
  await input.setValue(' abc-234 ')
  await submit()
  await flushPromises()
  expect(request(0).body).toEqual({ code: 'ABC234' })
  expect(input.element.value).toBe('')
  expect(view.text()).toContain('密钥失效')
  reply({ message: '请稍后重试' }, 429)
  await input.setValue('DEF234')
  await submit()
  await flushPromises()
  expect(input.element.value).toBe('DEF234')
  expect(view.text()).toContain('请稍后重试')
  const pending = pendingResponse()
  fetchMock.mockReturnValueOnce(pending.promise)
  await submit()
  await submit()
  expect(fetchMock).toHaveBeenCalledTimes(3)
  expect(input.element.readOnly).toBe(true)
  reply({ id: 'test', role: 'user' })
  pending.reply({ ok: true })
  await flushPromises()
  expect(request(3).path).toBe('/api/me')
  expect(session.login).toBe(false)
})

test('提交失败不重放密钥，身份未恢复时允许重新输入', async () => {
  const { fetchMock, reply } = mockHttp()
  const view = mobileDialog()
  for (const ambiguous of [true, false]) {
    if (ambiguous) fetchMock.mockRejectedValueOnce(new Error('offline'))
    else reply({ ok: true })
    reply({}, 401)
    await view.get('input').setValue('ABCD23')
    await view.get('form').trigger('submit')
    await flushPromises()
    expect(view.text()).toContain(ambiguous ? '网络异常' : '未能确认登录状态')
    expect(view.get('input').element.readOnly).toBe(false)
  }
  expect(fetchMock).toHaveBeenCalledTimes(4)
})

test.each([true, false])('关闭时取消在途兑换或身份核对 %s', async (duringLogin) => {
  const { fetchMock, reply, request } = mockHttp()
  const view = mobileDialog()
  const pending = pendingResponse()
  if (!duringLogin) reply({ ok: true })
  fetchMock.mockReturnValueOnce(pending.promise)
  await view.get('input').setValue('ABCD23')
  await view.get('form').trigger('submit')
  await flushPromises()
  view.unmount()
  expect(request(duringLogin ? 0 : 1).signal?.aborted).toBe(true)
  pending.reply({}, 500)
  await flushPromises()
  expect(fetchMock).toHaveBeenCalledTimes(duringLogin ? 1 : 2)
})
