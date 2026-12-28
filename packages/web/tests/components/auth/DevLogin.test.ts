// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, expect, test, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/App.vue'
import { useSessionStore } from '@/stores/session'
import { setupWeb } from '../../setup'
import { mockHttp, pendingResponse } from '../../mocks/http'
import { config } from '../../fixtures/portal'
import { portalRoute } from '@/router/portal'
vi.mock('element-plus/es/components/dialog/style/css', () => ({}))
setupWeb()
afterEach(() => vi.unstubAllEnvs())

test(
  '本地开发从登录切到模拟账号，重新核实角色，换号或封禁后清除旧身份',
  { timeout: 20000 },
  async () => {
    vi.stubEnv('MODE', 'development')
    const session = useSessionStore()
    expect(session.localLogin).toBe(true)
    const router = createRouter({ history: createMemoryHistory(), routes: [portalRoute] })
    await router.push('/')
    const { fetchMock } = mockHttp()
    const pending = pendingResponse()
    let user: null | { id: string; role: string; nickname: string } = null
    const accounts: string[] = []
    fetchMock.mockImplementation(async (url, opts) => {
      if (url === '/api/config/public') return Response.json(config)
      if (url === '/api/me') return Response.json(user || {}, { status: user ? 200 : 401 })
      if (url === '/api/dev/login') {
        const { account } = JSON.parse(String(opts?.body))
        accounts.push(account)
        if (account === 'admin') return pending.promise
        if (account === 'user0') return Response.json({ message: '服务暂不可用' }, { status: 503 })
        user = account === 'superadmin' ? { id: '1', role: 'super_admin', nickname: '站长' } : null
        return Response.json({})
      }
      return Response.json({ items: [], count: 0 })
    })
    const view = mount(App, {
      global: {
        plugins: [router],
        stubs: {
          ElDialog: {
            template:
              '<section><slot/><button class="close" @click="$emit(\'close\'); $emit(\'closed\')"/></section>',
          },
        },
      },
    })
    await flushPromises()
    await view.get('.login').trigger('click')
    await vi.dynamicImportSettled()
    expect(view.findAll('.identities button')).toHaveLength(5)
    session.retryIn = 3
    await flushPromises()
    expect(view.text()).toContain('3 秒后自动确认')
    session.retryIn = 0
    const choose = async (n: number) => {
      await view.findAll('.identities button')[n].trigger('click')
      await flushPromises()
    }
    const admin = view.findAll('.identities button')[1]
    await Promise.all([admin.trigger('click'), admin.trigger('click')])
    expect(accounts).toEqual(['admin'])
    expect(view.text()).toContain('登录中')
    pending.reply({})
    await flushPromises()
    expect(view.text()).toContain('无法恢复会话')
    await choose(2)
    expect(view.text()).toContain('服务暂不可用')
    await choose(0)
    expect(session.isAdmin).toBe(true)
    expect(view.get('.login').text()).toBe('切换身份')
    await view.get('.login').trigger('click')
    await flushPromises()
    expect(view.text()).toContain('站长')
    await choose(4)
    expect(session.user).toBeUndefined()
    expect(view.text()).toContain('已封禁用户无法登录')
    await view.get('.close').trigger('click')
    expect(session.login).toBe(false)
  },
)
test('真实微信联调可关闭开发登录', () => {
  vi.stubEnv('MODE', 'development')
  vi.stubEnv('VITE_AUTH_MODE', 'wechat')
  expect(useSessionStore().localLogin).toBe(false)
})
