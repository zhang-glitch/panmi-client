// @vitest-environment jsdom
import { choose } from '../../fields'
import { test, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import OrderedList from '@/modules/admin/OrderedList.vue'
import { setupWeb } from '../../setup'
setupWeb()
test('方向键、选序号、触摸拖动产生相同顺序，拖出列表或取消不移动', async () => {
  const items = [
    { order: 1, id: 'a' },
    { order: 2, id: 'b' },
  ]
  const view = mount(OrderedList, { props: { items, identify: (x: any) => x.id } })
  const [a, b] = view.findAll('.handle')
  await a.trigger('keydown.up')
  await a.trigger('keydown.down')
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
