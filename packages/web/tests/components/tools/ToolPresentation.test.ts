// @vitest-environment jsdom
import ToolIcon from '@/modules/tools/ToolIcon.vue'
import ToolMenu from '@/views/portal/tools/components/ToolMenu.vue'
import { expect, test, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ToolCard from '@/modules/tools/ToolCard.vue'
import ToolFilterRow from '@/views/portal/tools/components/ToolFilterRow.vue'
import { tool } from '../../fixtures/tools'
import { config } from '../../fixtures/portal'
import { useSiteStore } from '@/stores/site'
import { setupWeb } from '../../setup'
setupWeb()
test('工具卡片按分类回退图标，详情展示全部标签，缺少标签时隐藏标签区', async () => {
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
test.each([
  ['双语词典', 'translate'],
  ['播客', 'wave'],
  ['时区', 'historyRank'],
  ['排班', 'calendar'],
  ['pdf 转换', 'file'],
  ['任务清单', 'list'],
  ['json 校验', 'code'],
  ['渐变取色', 'palette'],
  ['趋势看板', 'trend'],
  ['页面预览', 'site'],
  ['依赖分析', 'layers'],
])('同一分类按工具用途选择图标 %s', (name, glyph) => {
  const view = mount(ToolIcon, { props: { tool: { name, category: 'dev' } } })
  expect(view.get('.tool-icon').attributes('data-glyph')).toBe(glyph)
})

test('详情显示无主机名地址和首次收录时间，标题栏关闭按钮调用弹窗关闭', async () => {
  const close = vi.fn()
  const item = {
    ...tool,
    id: 'a',
    submitterName: '投稿人',
    url: 'about:blank',
    listedAt: '2026-12-15T00:00:00Z',
    isFavorite: false,
  }
  const view = mount(ToolCard, {
    props: { tool: item, busy: false },
    global: {
      stubs: {
        ElDialog: {
          setup: () => ({ close }),
          template: '<div><slot name="header" :close="close"/><slot/></div>',
        },
      },
    },
  })
  await view.get('.more').trigger('click')
  expect(view.get('.address').text()).toContain(item.url)
  expect(view.get('.detail-source').text()).toContain('收录')
  await view.get('.close-preview').trigger('click')
  expect(close).toHaveBeenCalledOnce()
})

test('管理菜单首次按下方向键后交给下拉框，关闭还焦，已移除按钮不打开', async () => {
  const handleOpen = vi.fn(),
    handleClose = vi.fn()
  const props = { name: '画板', busy: false, disabled: false }
  const global = {
    stubs: { ElDropdown: { methods: { handleOpen, handleClose }, template: '<div class="dropdown"/>' } },
  }
  const view = mount(ToolMenu, { attachTo: document.body, props, global })
  const button = view.get('button')
  await button.trigger('keydown', { key: 'ArrowDown' })
  await view.vm.$nextTick()
  expect(handleOpen).toHaveBeenCalledOnce()
  view.getComponent({ ref: 'dropdown' }).vm.$emit('visible-change', true)
  await button.trigger('click')
  expect(handleOpen).toHaveBeenCalledOnce()
  expect(button.attributes('aria-expanded')).toBe('true')
  await button.trigger('keydown', { key: 'Escape' })
  expect(handleClose).toHaveBeenCalledOnce()
  expect(document.activeElement).toBe(button.element)
  const detached = mount(ToolMenu, { props, global })
  await detached.get('button').trigger('click')
  await detached.vm.$nextTick()
  expect(handleOpen).toHaveBeenCalledOnce()
})
