// @vitest-environment jsdom
import { test, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import DecisionDialog from '@/views/admin/review/components/DecisionDialog.vue'
import { setupWeb, stubDialogs } from '../../setup'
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
      .findAll('.field-row')
      .filter((row) => row.get('dd:last-child').text().includes('已改'))
      .map((row) => row.get('dt').text()),
  ).toEqual(['名称', '网址', '简介', '标签'])
  expect(view.find('a').exists()).toBe(false)
})
test('新稿无历史版本时只展示候选，不虚构差异', () => {
  const view = mount(ToolComparison, {
    props: { entry: { ...reviewItem, approved: undefined, candidate: { ...candidate, tags: [] } } },
  })
  expect(view.findAll('h3').map((x) => x.text())).toEqual(['候选版本'])
  expect(view.findAll('.field-row').every((row) => row.findAll('dd').length === 1)).toBe(true)
  expect(view.findAll('dd').at(-1)?.text()).toMatch(/候选版本\s*无$/)
  expect(view.find('b').exists()).toBe(false)
})

test('两份历史稿件均不可读取时明确提示', () => {
  const view = mount(ToolComparison, {
    props: { entry: { ...reviewItem, approved: undefined, candidate: undefined } },
  })
  expect(view.text()).toContain('稿件内容不可用')
})
test('删除前预览已发布版和关联候选，仅有候选或内容不可用时给出对应提示', async () => {
  stubDialogs()
  const view = mount(DecisionDialog, {
    props: { entry: reviewItem, action: 'delete' },
    global: { stubs: { FormDialog: { template: '<section><slot :close="() => {}" /></section>' } } },
  })
  expect(view.get('strong').text()).toBe(online.name)
  expect(view.text()).toContain('同时删除候选稿「' + candidate.name + '」')
  await view.setProps({ entry: { ...reviewItem, approved: undefined } })
  expect(view.get('strong').text()).toBe(candidate.name)
  expect(view.text()).not.toContain('同时删除')
  await view.setProps({ entry: { ...reviewItem, approved: undefined, candidate: undefined } })
  expect(view.text()).toContain('稿件内容不可用')
})
