// @vitest-environment jsdom
import { expect, test } from 'vitest'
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
  const tags = () => view.findAll('.detail-tags span').map((tag) => tag.text())
  expect(tags()).toEqual(['dev', 'a', 'b', 'c'])
  expect(view.get('.detail-source').text()).toContain('作者 分享')
  await view.setProps({ tool: { ...item, category: '', submitterName: '' } })
  expect(tags()).toEqual(['a', 'b', 'c'])
  await view.setProps({ tool: { ...item, tags: undefined!, submitterName: '' } })
  expect(tags()).toEqual(['dev'])
  await view.setProps({ tool: { ...item, category: '', tags: [], submitterName: '' } })
  expect(view.find('.detail-tags').exists()).toBe(false)
  expect(view.find('.correction').exists()).toBe(false)
  useSiteStore().config = config
  await view.vm.$nextTick()
  expect(view.get('.correction').attributes('href')).toBe(config.site.feedbackTarget)
  await view.get('#close').trigger('click')
  expect(view.find('.tool-detail').exists()).toBe(false)
})
test('标签横滑只拦截可滚动的纵向滚轮，保留缩放、原生横滑与边界翻页', async () => {
  const view = mount(ToolFilterRow, { props: { items: ['a', 'b'], selected: [] } })
  const rail = view.get('.tags').element
  const wheel = (options: WheelEventInit) =>
    rail.dispatchEvent(new WheelEvent('wheel', { cancelable: true, deltaY: 2, ...options }))
  expect(wheel({ ctrlKey: true })).toBe(true)
  expect(wheel({ shiftKey: true })).toBe(true)
  expect(wheel({ deltaX: 1 })).toBe(true)
  expect(wheel({ deltaY: 0 })).toBe(true)
  expect(wheel({ deltaMode: 1 })).toBe(false)
  expect(rail.scrollLeft).toBe(32)
  expect(wheel({})).toBe(false)
  Object.defineProperty(rail, 'scrollLeft', { get: () => 34, set: () => {} })
  expect(wheel({})).toBe(true)
})
