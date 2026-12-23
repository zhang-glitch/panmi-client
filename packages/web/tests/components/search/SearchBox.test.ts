// @vitest-environment jsdom
import { nextTick } from 'vue'
import { mount, enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import SearchBox from '@/modules/search/SearchBox.vue'
import { getSuggestions } from '@/api/search'

vi.mock('@/api/search', () => ({ getSuggestions: vi.fn() }))
enableAutoUnmount(afterEach)
afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
  vi.useRealTimers()
})
beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn()
})

test('空白内容不提交，有效关键词去掉首尾空格', async () => {
  const box = mount(SearchBox, { props: { keyword: '' } })
  await box.get('input').setValue('  ')
  await box.get('form').trigger('submit')
  expect(box.emitted('search')).toBeUndefined()
  await box.get('input').setValue('  配色  ')
  expect(box.vm.keywordDraft()).toBe('配色')
  box.vm.focus()
  await box.get('form').trigger('submit')
  expect(box.emitted('search')).toEqual([['配色']])
  expect(box.get('input').element.value).toBe('配色')
})

test('联想防抖后可用方向键选择并提交', async () => {
  vi.useFakeTimers()
  vi.mocked(getSuggestions).mockResolvedValue({ items: ['摄影入门', '摄影构图'] })
  const box = mount(SearchBox, { props: { keyword: '' } })
  const input = box.get('input')
  await nextTick()
  await input.trigger('focus')
  await input.setValue('摄')
  await input.setValue('摄影')
  await vi.advanceTimersByTimeAsync(220)
  expect(getSuggestions).toHaveBeenCalledTimes(1)
  expect(input.attributes('aria-expanded')).toBe('true')
  await input.trigger('keydown', { key: 'ArrowDown' })
  await input.trigger('keydown', { key: 'ArrowDown' })
  expect(box.get('[aria-selected="true"]').text()).toBe('摄影构图')
  expect(vi.mocked(HTMLElement.prototype.scrollIntoView).mock.contexts).toEqual([
    box.get('#opt0').element,
    box.get('#opt1').element,
  ])
  await box.get('form').trigger('submit')
  expect(box.emitted('search')).toEqual([['摄影构图']])
  expect(input.element.value).toBe('摄影构图')
})

test('输入法组合期间不选词，上键反向循环，Esc 关闭并支持清空和回填', async () => {
  vi.useFakeTimers()
  vi.mocked(getSuggestions).mockResolvedValue({ items: ['甲', '乙'] })
  const box = mount(SearchBox, { props: { keyword: '原词' } })
  const input = box.get('input')
  await nextTick()
  await input.trigger('focus')
  await vi.advanceTimersByTimeAsync(220)
  await input.trigger('keydown', { key: 'ArrowDown', isComposing: true })
  expect(input.attributes('aria-activedescendant')).toBeUndefined()
  await input.trigger('keydown', { key: 'ArrowUp' })
  expect(input.attributes('aria-activedescendant')).toBe('opt1')
  await input.trigger('keydown', { key: 'ArrowUp' })
  expect(input.attributes('aria-activedescendant')).toBe('opt0')
  await input.trigger('keydown', { key: 'Escape' })
  expect(input.attributes('aria-expanded')).toBe('false')
  await box.get('.clear').trigger('click')
  expect(input.element.value).toBe('')
  await box.setProps({ keyword: '新词' })
  expect(input.element.value).toBe('新词')
  await vi.advanceTimersByTimeAsync(220)
  const down = new MouseEvent('mousedown', { cancelable: true })
  box.get('#opt0').element.dispatchEvent(down)
  expect(down.defaultPrevented).toBe(true)
  await box.get('#opt0').trigger('click')
  expect(box.emitted('search')).toEqual([['甲']])
  await input.trigger('blur')
  expect(input.attributes('aria-expanded')).toBe('false')
})

test('离开输入框后旧联想不可重新展开，接口失败时仍能搜索', async () => {
  vi.useFakeTimers()
  let complete!: (value: { items: string[] }) => void
  vi.mocked(getSuggestions)
    .mockReturnValueOnce(
      new Promise((resolve) => {
        complete = resolve
      }),
    )
    .mockRejectedValueOnce(Error())
  const view = mount(SearchBox, { props: { keyword: '图' } })
  const input = view.get('input')
  await nextTick()
  await input.trigger('focus')
  await vi.advanceTimersByTimeAsync(220)
  await input.trigger('blur')
  complete({ items: ['旧结果'] })
  await vi.advanceTimersByTimeAsync(1)
  expect(view.find('[role=option]').exists()).toBe(false)
  await nextTick()
  await input.trigger('focus')
  await vi.advanceTimersByTimeAsync(220)
  await view.get('form').trigger('submit')
  expect(view.emitted('search')).toEqual([['图']])
})

test('组合输入不提交，Esc 后迟到的联想不重开列表', async () => {
  vi.useFakeTimers()
  let finish!: (page: { items: string[] }) => void
  vi.mocked(getSuggestions).mockReturnValueOnce(
    new Promise((r) => {
      finish = r
    }),
  )
  const box = mount(SearchBox, { props: { keyword: '新' } })
  const input = box.get('input')
  await nextTick()
  await input.trigger('focus')
  await input.trigger('compositionstart')
  await box.get('form').trigger('submit')
  expect(box.emitted('search')).toBeUndefined()
  await input.trigger('compositionend')
  await vi.advanceTimersByTimeAsync(220)
  await input.trigger('keydown', { key: 'Escape' })
  finish({ items: ['新词'] })
  await vi.advanceTimersByTimeAsync(1)
  expect(input.attributes('aria-expanded')).toBe('false')
})
