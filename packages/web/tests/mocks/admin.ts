import { choose, mockConfirm } from '../fields'
import { vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { adminRoute } from '@/router/admin'
import { useSessionStore } from '@/stores/session'
import { config, user } from '../fixtures/portal'
import { searchConfig, pointsConfig, toolConfig, catalog } from '../fixtures/admin'
import { stubDialogs } from '../setup'
type Call = { path: string; body: any; method: string; headers: Headers }
export function response(data: unknown, status = 200, etag = '"1"', applied = 'saved') {
  return Response.json(data, { status, headers: { ETag: etag, 'X-Config-State': applied } })
}
// 使用真实路由与请求适配，仅在传输边界替换响应。
export async function adminPage(
  page: string,
  reply: (call: Call) => Response | Promise<Response> | undefined = () => undefined,
) {
  stubDialogs()
  const confirm = mockConfirm()
  const calls: Call[] = []
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      adminRoute,
      { path: '/', component: { template: '<p>首页</p>' } },
      { path: '/:pathMatch(.*)*', component: { template: '<p>其他</p>' } },
    ],
  })
  const session = useSessionStore()
  session.user = { ...user, role: 'admin' }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const call = {
        path: url.slice(4),
        method: init.method || 'GET',
        body: init.body && JSON.parse(String(init.body)),
        headers: new Headers(init.headers),
      }
      calls.push(call)
      const override = reply(call)
      if (override) return override
      const map: Record<string, unknown> = {
        '/admin/config/search_config': searchConfig,
        '/admin/config/tool_config': toolConfig,
        '/admin/config/points_config': pointsConfig,
        '/admin/search-catalog': catalog,
        '/admin/search-sources': {runtime:null,days:[],history:[]},
        '/config/public': config,
      }
      return response(map[call.path] ?? { items: [], count: 0 })
    }),
  )
  await router.push('/admin/' + page)
  const view = mount({ template: '<RouterView/>' }, { global: { plugins: [router] } })
  await flushPromises()
  const buttons = (text: string) =>
    view.findAll('button').filter((x) => (x.text() || x.attributes('aria-label')) === text)
  async function click(text: string, i = 0) {
    const b = buttons(text)[i]
    if (!b) throw new Error('缺少 ' + text + ' ' + view.text().slice(-250))
    await b.trigger('click')
    await flushPromises()
  }
  async function go(path: string) {
    await router.push('/admin/' + path)
    await flushPromises()
  }
  async function fill(sel: string, v: string | boolean) {
    if (sel.endsWith('.app-select')) await choose(view, v, 0, sel.slice(0, -11).trim())
    else await view.get(sel).setValue(v)
    await flushPromises()
  }
  const writes = () => calls.filter((x) => x.method !== 'GET')
  return { view, click, buttons, go, router, session, calls, confirm, fill, writes }
}
