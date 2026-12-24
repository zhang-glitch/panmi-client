// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { test, expect, vi } from 'vitest'
import { setupWeb, mountLogic, stubDialogs } from '../setup'
import AppSelect from '@/components/AppSelect.vue'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import BackToTop from '@/components/BackToTop.vue'
import { useCopy } from '@/components/useCopy'
setupWeb()

test('手机选择面板不重复选中，未选时读屏不播报空值，取消后还原展开状态', async () => {
  stubDialogs()
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  const view = mount(AppSelect, { props: { mobileSheet: true, options: { a: '甲', b: '乙' } } })
  const open = view.get('.mobile-picker')
  expect(open.attributes('aria-label')).toBe('请选择')
  await open.trigger('click')
  const sheet = document.querySelector<HTMLDialogElement>('.picker-sheet')!
  expect(sheet.open).toBe(true)
  const first = sheet.querySelector<HTMLButtonElement>('[data-value=a]')!
  first.click()
  expect(sheet.open).toBe(false)
  expect(view.emitted('update:modelValue')).toEqual([['a']])
  await view.setProps({ modelValue: 'a' })
  await open.trigger('click')
  first.click()
  expect(view.emitted('change')).toEqual([['a']])
  await open.trigger('click')
  sheet.close()
  sheet.dispatchEvent(new Event('close'))
  await view.vm.$nextTick()
  expect(open.attributes('aria-expanded')).toBe('false')
})

test('浮动回顶避开可见底栏，忽略隐藏项，底栏移除后复位', async () => {
  vi.stubGlobal('scrollY', 600)
  const bar = document.createElement('div')
  bar.id = 'bottom'
  const save = document.createElement('div')
  save.className = 'admin-save'
  vi.spyOn(bar, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, innerHeight - 70, 320, 70))
  document.body.append(bar, save)
  const view = mount(BackToTop, { attachTo: document.body })
  await flushPromises()
  expect(view.get('button').element.style.bottom).toBe('82px')
  save.append(document.createElement('span'))
  await flushPromises()
  bar.remove()
  save.remove()
  await flushPromises()
  expect(view.get('button').element.style.bottom).toBe('20px')
})

test('过期的剪贴板读写不会覆盖当前提示，成功反馈按最新消息计时', async () => {
  vi.useFakeTimers()
  const { state } = mountLogic(useCopy)
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(Error())
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await Promise.all([state.copy('旧'), state.copy('失败'), state.copy('新')])
  expect(state.manual.value).toBe('')
  expect(state.copied.value).toBe('新')
  const view = mount(SuccessFeedback, { props: { modelValue: '成功' } })
  await vi.advanceTimersByTimeAsync(1600)
  expect(state.copied.value).toBe('')
  await view.setProps({ modelValue: '已更新' })
  await vi.advanceTimersByTimeAsync(2399)
  expect(view.emitted('update:modelValue')).toBeUndefined()
  await vi.advanceTimersByTimeAsync(1)
  expect(view.emitted('update:modelValue')).toEqual([['']])
})

test('迟到的复制成功不再显示已复制，旧接口成功时同样清除手动复制', async () => {
  const { state } = mountLogic(useCopy)
  let finish!: () => void
  const writeText = vi
    .fn()
    .mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)))
    .mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const late = state.copy('迟到')
  await state.copy('当前')
  finish()
  await late
  expect(state.copied.value).toBe('当前')
})

test('等待手动复制框期间复制状态被重置，不再显示旧内容', async () => {
  const { state } = mountLogic(useCopy)
  vi.stubGlobal('navigator', {
    clipboard: {
      // 在失败响应之后、手动复制框挂载之前插入一次重置。
      writeText: () => ({
        then(_resolve: unknown, reject: (reason: Error) => void) {
          reject(Error('已拒绝'))
          queueMicrotask(() => state.reset())
        },
      }),
    },
  })
  await state.copy('旧内容')
  expect(state.manual.value).toBe('')
})
test('等待手动复制框期间复制状态被重置，不再显示旧内容', async () => {
  const { state } = mountLogic(useCopy)
  vi.stubGlobal('navigator', {
    clipboard: {
      // 在失败响应之后、手动复制框挂载之前插入一次重置。
      writeText: () => ({
        then(_resolve: unknown, reject: (reason: Error) => void) {
          reject(Error('已拒绝'))
          queueMicrotask(() => state.reset())
        },
      }),
    },
  })
  await state.copy('旧内容')
  expect(state.manual.value).toBe('')
})
test('切换到移动布局时释放桌面选择器，保留选项', async () => {
  const media = Object.assign(new EventTarget(), { matches: false })
  vi.stubGlobal('matchMedia', () => media)
  const view = mount(AppSelect, {
    props: { mobileSheet: true, options: { a: '选项' }, modelValue: 'a' },
  })
  await flushPromises()
  expect(view.find('.el-select').exists()).toBe(true)
  media.matches = true
  media.dispatchEvent(new Event('change'))
  await flushPromises()
  expect(view.get('.mobile-picker').text()).toContain('选项')
})
