// @vitest-environment jsdom
import { choose } from '../../fields'
import { test, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import OrderedList from '@/modules/admin/OrderedList.vue'
import { setupWeb } from '../../setup'
setupWeb()
test('二十项排序只展示当前序号，不预先挂载所有下拉项', async () => {
  const items = Array.from({ length: 20 }, (_, i) => ({ order: i + 1 }))
  const view = mount(OrderedList, { props: { items, identify: (row) => String(row.order) } })
  await view.vm.$nextTick()
  const fields = view.findAll('.app-select')
  expect(fields).toHaveLength(20)
  expect(fields[0].text()).toBe('1')
  expect(fields[19].text()).toBe('20')
  expect(document.querySelectorAll('.app-picker [role=option]')).toHaveLength(0)
})
test('方向键、选序号、触摸拖动产生相同顺序，拖出列表或取消不移动', async () => {
  const items = [
    { order: 1, id: 'a' },
    { order: 2, id: 'b' },
  ]
  const view = mount(OrderedList, { props: { items, identify: (x: any) => x.id } })
  const [a, b] = view.findAll('.handle')
  await a.trigger('keydown.up')
  await a.trigger('keydown.down')
  expect(view.get('.moved .handle').attributes('aria-label')).toBe('移动 a')
  await view.get('.moved').trigger('animationend')
  expect(view.find('.moved').exists()).toBe(false)
  await b.trigger('keydown.home')
  await a.trigger('keydown.end')
  await a.trigger('pointermove')
  await b.trigger('keydown.up')
  await choose(view, 1)
  Object.defineProperty(a.element, 'setPointerCapture', { value: vi.fn() })
  Object.defineProperty(document, 'elementFromPoint', {
    configurable: true,
    value: vi.fn().mockReturnValueOnce(null).mockReturnValue(b.element),
  })
  await a.trigger('pointerdown')
  await a.trigger('pointercancel')
  await a.trigger('pointerdown')
  await a.trigger('keydown.esc')
  await a.trigger('pointerup')
  await a.trigger('pointerdown')
  await a.trigger('pointerup')
  await a.trigger('pointerdown')
  await a.trigger('pointerup')
  await a.trigger('pointerdown')
  await a.trigger('pointermove')
  expect(view.find('.destination').exists()).toBe(true)
  await a.trigger('pointercancel')
  const results = view.emitted('change')!
  expect(results).toHaveLength(6)
  for (const [list] of results)
    expect(list).toEqual([
      { order: 1, id: 'b' },
      { order: 2, id: 'a' },
    ])
  expect(items[0].order).toBe(1)
})

test('排序事件后页面立即卸载，下一帧不再尝试聚焦旧手柄', async () => {
  const items = [{ order: 1 }, { order: 2 }]
  const view = mount(OrderedList, { props: { items, identify: (row) => String(row.order) } })
  const focus = vi.spyOn(view.findAll<HTMLButtonElement>('.handle')[1].element, 'focus')
  const moved = view.get('.handle').trigger('keydown.down')
  view.unmount()
  await moved
  expect(focus).not.toHaveBeenCalled()
})
