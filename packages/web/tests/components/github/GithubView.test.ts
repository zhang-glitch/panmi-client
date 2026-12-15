// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { vi } from 'vitest'
import { expect, test } from 'vitest'
import GithubView from '@/views/portal/github/GithubView.vue'
import { useSiteStore } from '@/stores/site'
import { config } from '../../fixtures/portal'
import { setupWeb } from '../../setup'
import { mockHttp } from '../../mocks/http'

vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({}) }))
setupWeb()
test('失败后重试当前榜单，缓存提示与空列表可以同时展示', async () => {
  const { reply, request } = mockHttp()
  useSiteStore().config = config
  reply({ message: '榜单不可用' }, 503)
  const view = mount(GithubView)
  await flushPromises()
  expect(view.get('.end').text()).toContain('榜单不可用')
  reply({ items: [], stale: true, fetchedAt: '2026-12-15', period: 'lastWeek' })
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(request(1).path).toBe(request(0).path)
  expect(view.text()).toContain('正在展示缓存榜单')
  expect(view.get('.end').text()).toContain('暂无结果')
})
