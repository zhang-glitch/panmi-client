// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ToolCard from '@/modules/tools/ToolCard.vue'
import ToolFilterRow from '@/views/portal/tools/components/ToolFilterRow.vue'
import { tool } from '../../fixtures/tools'
import { config } from '../../fixtures/portal'
import { useSiteStore } from '@/stores/site'
import { setupWeb } from '../../setup'
setupWeb()
test('工具卡片按分类回退图标，详情展示全部标签，兼容缺少标签的历史条目', async () => {
  const item = {
    ...tool,
    id: '1',
    category: 'dev',
    tags: ['a', 'b', 'c'],
    isFavorite: false,
    submitterName: '作者',
  }
  const view = mount(ToolCard, {
    props: { tool: item, busy: false },
    global: {
      stubs: {
        ElDialog: {
          template: '<div><slot/><button id="close" @click="$emit(\'update:modelValue\',false)"/></div>',
        },
      },
    },
  })
  expect(view.get('.tool-icon').attributes('data-kind')).toBe('code')
  expect(view.text()).toContain('+1')
  await view.get('.more').trigger('click')
  expect(view.get('.tool-detail').text()).toContain('dev · a · b · c')
  expect(view.text()).toContain('由 作者 分享')
  await view.setProps({ tool: { ...item, category: '', submitterName: '' } })
  expect(view.get('.tool-detail small').text()).toBe('a · b · c')
  await view.setProps({ tool: { ...item, tags: undefined!, submitterName: '' } })
  expect(view.get('.tool-detail small').text()).toBe('dev')
  await view.setProps({ tool: { ...item, category: '', tags: [], submitterName: '' } })
  expect(view.find('.tool-detail small').exists()).toBe(false)
  expect(view.find('.correction').exists()).toBe(false)
  useSiteStore().config = config
  await view.vm.$nextTick()
  expect(view.get('.correction').attributes('href')).toBe(config.site.feedbackTarget)
  await view.get('#close').trigger('click')
  expect(view.find('.tool-detail').exists()).toBe(false)
})
test('折叠保留选中项，变宽后自动取消折叠', async () => {
  const items = ['a', 'b', 'c', 'd'].map((code) => ({ code, label: code }))
  const view = mount(ToolFilterRow, { props: { items, modelValue: 'd' } })
  const row = view.get('.filter-row').element
  Object.defineProperty(row, 'clientWidth', { value: 160 })
  let width = 160
  vi.spyOn(row, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, width, 30))
  for (const b of view.findAll('button'))
    vi.spyOn(b.element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 45, 30))
  view.element.setAttribute('style', 'column-gap:4px')
  await view.setProps({ items: [...items] })
  expect(view.findAll('.chip.omitted')).toHaveLength(2)
  expect(view.get('[aria-pressed=true]').classes()).not.toContain('omitted')
  await view.get('.toggle').trigger('click')
  expect(view.findAll('.chip.omitted')).toHaveLength(0)
  await view.get('.toggle').trigger('click')
  await view.setProps({ modelValue: 'a' })
  expect(view.findAll('.chip.omitted')).toHaveLength(2)
  await view.setProps({ modelValue: '', tags: true })
  expect(view.findAll('.tags .omitted')).toHaveLength(2)
  width = 400
  await view.setProps({ items: [...items] })
  expect(view.get('.toggle').classes()).toContain('omitted')
  vi.stubGlobal('innerWidth', 375)
  width = 160
  await view.setProps({ modelValue: 'd' })
  expect(view.findAll('.tags .omitted')).toHaveLength(0)
})
