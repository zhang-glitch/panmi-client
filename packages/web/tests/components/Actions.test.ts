// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, test } from 'vitest'
import ActionLink from '@/components/ActionLink.vue'
import IconButton from '@/components/IconButton.vue'
import { submissionTone } from '@/modules/tools/submissionTone'
import StatusDot from '@/components/StatusDot.vue'

for (const [name, component] of Object.entries({ ActionLink, IconButton })) {
  test(name + ' 保留按钮语义、焦点属性和加载防重', async () => {
    const view = mount(component, {
      attrs: { 'aria-label': '删除记录' },
      props: { danger: true },
      slots: { default: '删除' },
    })
    const button = view.get('button')
    expect(button.attributes('aria-label')).toBe('删除记录')
    expect(button.attributes('type')).toBe('button')
    expect(button.classes()).toContain('danger')
    await button.trigger('click')
    await view.setProps({ busy: true })
    expect(button.attributes('aria-busy')).toBe('true')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.get('.pending').text()).toBe('删除')
    await button.trigger('click')
    expect(view.emitted('click')).toHaveLength(1)
    await view.setProps({ busy: false, disabled: true, danger: false })
    expect(button.classes()).not.toContain('danger')
    expect(button.attributes('disabled')).toBeDefined()
  })
}

test('原版仍在展示时优先呈现新版的审核状态', () => {
  expect(submissionTone({ status: 'approved', visible: true })).toBe('success')
  expect(submissionTone({ status: 'approved', visible: false })).toBe('default')
  expect(submissionTone({ status: 'pending', visible: true })).toBe('warning')
  expect(submissionTone({ status: 'rejected', visible: true })).toBe('error')
})

test('状态在同一个记录上更新，语义色和可读文案独立', async () => {
  const view = mount(StatusDot, { props: { type: 'warning' }, slots: { default: '待审核' } })
  expect(view.text()).toBe('待审核')
  for (const type of ['warning', 'success', 'error', 'processing', 'default'] as const) {
    await view.setProps({ type })
    expect(view.attributes('data-tone')).toBe(type)
    expect(view.find('button,a').exists()).toBe(false)
  }
})
