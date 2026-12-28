// @vitest-environment jsdom
import { test, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { setupWeb } from '../setup'
import { adminPage, response } from '../mocks/admin'
import { pointsConfig } from '../fixtures/admin'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
setupWeb()

test('分类编辑保护未完成名称，组合输入不结束编辑，跨页恢复原名或新增标识', async () => {
  const { view, click, fill, go, writes } = await adminPage('tools')
  await fill('[aria-label=工具库简介]', '  常用工具 ')
  const previousSave = view.get('.admin-save .primary')
  await click('新增分类')
  await view.get('.pending-entry').trigger('submit')
  expect(view.findAll('.ordered-item')).toHaveLength(1)
  await fill('[aria-label=分类标识]', 'game')
  expect(view.get('#category-duplicate').text()).toBe('分类标识已存在')
  await fill('[aria-label=分类标识]', 'art')
  await view.get('.save-state .link').trigger('click')
  const state = view.getComponent(ConfigPanel).props('state')
  await previousSave.trigger('click')
  await state.save()
  expect(writes()).toHaveLength(0)
  await click('撤销修改')
  await click('恢复草稿')
  expect(view.get<HTMLInputElement>('[aria-label=分类标识]').element.value).toBe('art')
  await click('撤销修改')
  await click('新增分类')
  await fill('[aria-label=分类标识]', 'art')
  await fill('[aria-label=分类名称]', '美术')
  await view.get('.pending-entry').trigger('submit')
  await click('编辑 游戏')
  await fill('.rename input', '')
  await click('完成编辑')
  expect(view.get('.rename input').attributes('aria-invalid')).toBe('true')
  await click('编辑 美术')
  expect(view.find('[aria-label="分类名称（game）"]').exists()).toBe(true)
  await go('rules')
  await go('tools')
  await click('取消编辑')
  await click('编辑 游戏')
  await fill('.rename input', '游戏工具')
  const field = view.get('.rename input')
  field.element.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }),
  )
  await flushPromises()
  expect(view.find('.rename').exists()).toBe(true)
  await field.trigger('keydown.enter')
  await click('编辑 美术')
  await fill('.rename input', '')
  await go('rules')
  await go('tools')
  await view.get('.rename input').trigger('keydown', { key: 'Escape' })
  expect(view.find('[aria-label="编辑 art"]').exists()).toBe(true)
  await click('投稿设置')
  await click('取消')
  expect(view.find('dialog').exists()).toBe(false)
  const save = view.get('.admin-save .primary')
  view.unmount()
  await save.trigger('click')
  await flushPromises()
  expect(writes()).toHaveLength(0)
})

test('删除确认期间草稿重置不误删，编辑中的项目被删除后可继续编辑', async () => {
  const { view, click, fill } = await adminPage('tools')
  async function add() {
    await click('新增分类')
    await fill('[aria-label=分类标识]', 'art')
    await fill('[aria-label=分类名称]', '美术')
    await view.get('.pending-entry').trigger('submit')
  }
  await add()
  const remove = view.get('[aria-label="删除 美术"]')
  const edit = view.get('[aria-label="编辑 美术"]')
  const first = remove.trigger('click')
  await edit.trigger('click')
  await first
  await flushPromises()
  expect(view.find('.rename').exists()).toBe(false)
  await add()
  const task = view.get('[aria-label="删除 美术"]').trigger('click')
  view.getComponent(ConfigPanel).props('state').reset()
  await task
  await flushPromises()
  expect(view.findAll('.ordered-item')).toHaveLength(1)
  await add()
  const deleting = view.get('[aria-label="删除 美术"]').trigger('click')
  await view.get('.handle').trigger('keydown.down')
  await deleting
  await flushPromises()
  expect(view.get('.category-info').text()).toContain('游戏')
  expect(view.findAll('.ordered-item')).toHaveLength(1)
})

test('首次编辑出现保存栏、提示增高时避开当前输入框，内容可见时不滚动', async () => {
  const scroll = vi.fn()
  vi.stubGlobal('scrollBy', scroll)
  const disconnect = vi.fn()
  const observe = vi.fn()
  let resize!: () => void
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback
      }
      observe = observe
      disconnect = disconnect
    },
  )
  const { view, click } = await adminPage('rules')
  document.body.append(view.element)
  const field = view.findAll<HTMLInputElement>('.rules input')[1]
  field.element.focus()
  vi.spyOn(field.element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 475, 120, 40))
  await field.setValue('9')
  const bar = view.get('.admin-save').element
  expect(observe).toHaveBeenCalledWith(bar, { box: 'border-box' })
  const bounds = vi.spyOn(bar, 'getBoundingClientRect')
  bounds.mockReturnValue(new DOMRect(0, 490, 320, 60))
  resize()
  expect(scroll).toHaveBeenCalledWith(0, 109)
  bounds.mockReturnValue(new DOMRect(0, 560, 320, 60))
  resize()
  expect(scroll).toHaveBeenCalledTimes(1)
  bounds.mockReturnValue(new DOMRect(0, 470, 320, 150))
  resize()
  expect(scroll).toHaveBeenLastCalledWith(0, 129)
  await click('撤销修改')
  expect(disconnect).toHaveBeenCalled()
  view.unmount()
})

test('积分规则修改与保存，键盘遮挡时只滚动当前表单，失焦和弹窗不干扰', async () => {
  const viewport = Object.assign(new EventTarget(), { height: 420, offsetTop: 10 })
  vi.stubGlobal('visualViewport', viewport)
  const scroll = vi.fn()
  vi.stubGlobal('scrollBy', scroll)
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0)
    return 1
  })
  const { view, click, writes } = await adminPage('rules', (call) =>
    call.method === 'PUT' ? response({ ...pointsConfig, ...call.body.value }) : undefined,
  )
  const page = view.get('.config-page').element
  document.body.append(page.getRootNode())
  const fields = view.findAll<HTMLInputElement>('.rules input')
  const focused = fields[1].element
  focused.focus()
  await fields[1].setValue('9')
  await fields[2].setValue('4')
  const bar = view.get('.admin-save').element
  vi.spyOn(bar, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 500, 300, 60))
  vi.spyOn(focused, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 450, 120, 30))
  const resize = () => viewport.dispatchEvent(new Event('resize'))
  resize()
  expect(scroll).toHaveBeenCalledWith(0, 134)
  focused.blur()
  resize()
  const dialog = document.createElement('dialog')
  dialog.open = true
  const other = document.createElement('input')
  dialog.append(other)
  page.querySelector('fieldset')!.append(dialog)
  other.focus()
  resize()
  dialog.remove()
  vi.stubGlobal('visualViewport', undefined)
  fields[0].element.focus()
  expect(scroll).toHaveBeenCalledTimes(1)
  vi.stubGlobal('visualViewport', viewport)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await click('保存并生效')
  expect(writes()[0].body.value.rules).toMatchObject({ toolApproved: 9, detailUnlockCost: 4 })
  await vi.advanceTimersByTimeAsync(2400)
  expect(view.find('.success-feedback').exists()).toBe(false)
  view.unmount()
})

test('分类表单没有悬浮保存栏时也要避开底部导航和软键盘', async () => {
  const viewport = Object.assign(new EventTarget(), { height: 568, offsetTop: 0 })
  vi.stubGlobal('visualViewport', viewport)
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0)
    return 1
  })
  const scroll = vi.fn()
  vi.stubGlobal('scrollBy', scroll)
  const { view, click, fill } = await adminPage('tools')
  const nav = document.createElement('nav')
  nav.id = 'bottom'
  vi.spyOn(nav, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 501, 320, 67))
  const root = view.get('.config-page').element.getRootNode()
  document.body.append(nav, root)
  try {
    await click('新增分类')
    await fill('[aria-label=分类标识]', 'dev')
    expect(view.find('.admin-save').exists()).toBe(false)
    const input = view.get<HTMLInputElement>('[aria-label=分类名称]').element
    const bounds = vi.spyOn(input, 'getBoundingClientRect')
    bounds.mockReturnValue(new DOMRect(20, 475, 240, 30))
    input.focus()
    expect(scroll).toHaveBeenLastCalledWith(0, 88)
    bounds.mockReturnValue(new DOMRect(20, 387, 240, 30))
    viewport.height = 282
    viewport.offsetTop = 21
    viewport.dispatchEvent(new Event('resize'))
    expect(scroll).toHaveBeenLastCalledWith(0, 198)
  } finally {
    nav.remove()
    view.unmount()
  }
})

test('只添加分类时无需重复操作栏，输入法和取消确认保护待添加内容', async () => {
  const { view, fill, click, confirm } = await adminPage('tools')
  await click('新增分类')
  await fill('[aria-label=分类标识]', 'draft')
  expect(view.find('.admin-save').exists()).toBe(false)
  await view.get('.pending-entry').trigger('keydown.esc', { isComposing: true })
  expect(confirm).not.toHaveBeenCalled()
  confirm.mockReturnValueOnce(false)
  await click('取消')
  expect(view.get<HTMLInputElement>('[aria-label=分类标识]').element.value).toBe('draft')
  await click('取消')
  expect(view.find('.pending-entry').exists()).toBe(false)
  await fill('[aria-label=工具库简介]', '字'.repeat(54))
  expect(view.find('.intro-field .near-limit').exists()).toBe(true)
})
