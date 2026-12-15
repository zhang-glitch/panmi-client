// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, test } from 'vitest'
import GithubView from '@/views/github/GithubView.vue'
import { useSiteStore } from '@/stores/site'
import { config } from '../../fixtures/portal'
import { setupWeb } from '../../setup'
import { mockHttp } from '../../mocks/http'

setupWeb()
test('失败后重试当前榜单，缓存提示与空列表可以同时展示', async () => {
  const { reply, request } = mockHttp()
  useSiteStore().config = config
  reply({ message: '榜单不可用' }, 503)
  const view = mount(GithubView)
  await flushPromises()
  expect(view.get('.end').text()).toContain('榜单不可用')
  reply({ items: [], stale: true })
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(request(1).path).toBe(request(0).path)
  expect(view.text()).toContain('正在展示缓存榜单')
  expect(view.get('.end').text()).toBe('暂无结果')
})
