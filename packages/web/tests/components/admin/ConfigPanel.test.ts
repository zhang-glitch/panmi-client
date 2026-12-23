// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, provide } from 'vue'
import { createDrafts, draftKey, useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
import RulesView from '@/views/admin/rules/RulesView.vue'
import ToolsView from '@/views/admin/tools/ToolsView.vue'
import { setupWeb } from '../../setup'
import { pointsConfig } from '../../fixtures/admin'
import { response } from '../../mocks/admin'
setupWeb()
const Workspace = defineComponent({
  setup() {
    provide(draftKey, createDrafts())
  },
  template: '<slot/>',
})
test('配置加载期间两个编辑区不使用未加载的草稿', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {})),
  )
  for (const page of [RulesView, ToolsView]) {
    const view = mount(Workspace, {
      slots: { default: page },
      global: { stubs: { ConfigPanel: { template: '<section><slot/></section>' } } },
    })
    expect(view.find('input').exists()).toBe(false)
    view.unmount()
  }
})
test('错误定位展开折叠的详情，找不到匹配项时不移动焦点', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => response(pointsConfig)),
  )
  const editor = defineComponent({
    components: { ConfigPanel },
    setup() {
      return { state: useSection('rules') }
    },
    template:
      '<ConfigPanel title="配置" :state invalid="请检查配置"><details><summary>说明</summary><input/></details></ConfigPanel>',
  })
  const view = mount(Workspace, { slots: { default: editor }, attachTo: document.body })
  await flushPromises()
  const locate = view.get('[role=alert] button')
  await locate.trigger('click')
  expect(view.get('details').element.open).toBe(false)
  const field = view.get('input')
  field.element.setAttribute('aria-invalid', 'true')
  await locate.trigger('click')
  expect(view.get('details').element.open).toBe(true)
  expect(document.activeElement).toBe(field.element)
})
