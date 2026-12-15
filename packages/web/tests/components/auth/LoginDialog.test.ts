// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'
// 样式由浏览器回归覆盖，jsdom 只验证弹窗行为。
vi.mock('element-plus/es/components/dialog/style/css', () => ({}))
import LoginDialog from '@/modules/auth/LoginDialog.vue'
import { useSessionStore } from '@/stores/session'
import { setupWeb } from '../../setup'
import { mockHttp } from '../../mocks/http'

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
  await view.get('.link').trigger('click')
  await flushPromises()
  expect(view.get('img').attributes('src')).toBe('/qr.png')
  await view.get('img').trigger('error')
  expect(view.text()).toContain('二维码加载失败')
  expect(view.find('img').exists()).toBe(false)
  await view.get('.close').trigger('click')
  expect(session.login).toBe(false)
})
