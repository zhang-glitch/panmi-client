// @vitest-environment jsdom
import { test, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { setupWeb } from '../../setup'
import { reviewItem, candidate, online } from '../../fixtures/moderation'
import ToolComparison from '@/views/admin/review/components/ToolComparison.vue'
setupWeb()
test('保留两版完整地址，只标注不同字段，无分类配置时回退到原编码', () => {
  const view = mount(ToolComparison, { props: { entry: reviewItem } })
  expect(view.text()).toContain(online.url)
  expect(view.text()).toContain(candidate.url)
  expect(view.text()).toContain('pic')
  expect(
    view
      .findAll('dt')
      .filter((x) => x.text().includes('已改'))
      .map((x) => x.text().split(' ')[0]),
  ).toEqual(['名称', '网址', '简介', '标签'])
  expect(view.find('a').exists()).toBe(false)
})
test('新稿无历史版本时只展示候选，不虚构差异', () => {
  const view = mount(ToolComparison, {
    props: { entry: { ...reviewItem, approved: undefined, candidate: { ...candidate, tags: [] } } },
  })
  expect(view.findAll('section')).toHaveLength(1)
  expect(view.findAll('dd').at(-1)?.text()).toBe('无')
  expect(view.find('b').exists()).toBe(false)
})
