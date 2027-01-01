// @vitest-environment jsdom
import { mockConfirm } from '../../fields'
import { mount, flushPromises } from '@vue/test-utils'
import { test, expect, vi, beforeEach } from 'vitest'
import { setupWeb, stubDialogs } from '../../setup'
import { mockHttp } from '../../mocks/http'
import { config } from '../../fixtures/portal'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'
import SubmissionsPanel from '@/views/portal/account/panels/SubmissionsPanel.vue'
import SubmissionStatus from '@/modules/tools/SubmissionStatus.vue'
import FavoritesPanel from '@/views/portal/account/panels/FavoritesPanel.vue'
import RecordFooter from '@/views/portal/account/components/RecordFooter.vue'
import { tool, entry } from '../../fixtures/tools'

setupWeb()
beforeEach(() => {
  stubDialogs()
  useSiteStore().config = config
})
const global = { stubs: { RouterLink: true } }

test('手机底部面板支持遮罩和取消操作，离开缓存页后释放浮层', async () => {
  vi.stubGlobal('innerWidth', 375)
  const view = mount({
    components: { SubmissionStatus },
    data: () => ({ show: true, row: { ...entry, visible: false, hiddenReason: '链接失效' } }),
    template: `<KeepAlive>
      <SubmissionStatus v-if="show" :entry="row" name="画板" label="未展示" />
    </KeepAlive>`,
  })
  const trigger = view.get('button')
  await trigger.trigger('click')
  const panel = document.querySelector<HTMLDialogElement>('dialog.reason-panel')!
  expect(panel.open).toBe(true)
  expect(panel.querySelector('h2')!.textContent).toBe('画板')
  expect(panel.querySelector('h3')!.textContent).toBe('隐藏原因')
  panel.dispatchEvent(new Event('cancel'))
  await flushPromises()
  expect(panel.open).toBe(false)
  await trigger.trigger('click')
  document.querySelector<HTMLButtonElement>('.reason-panel button')!.click()
  await flushPromises()
  expect(document.querySelector('.reason-panel')).toBeNull()
  await trigger.trigger('click')
  document.querySelector<HTMLDialogElement>('.reason-panel')!.click()
  await flushPromises()
  expect(document.querySelector('.reason-panel')).toBeNull()
  await trigger.trigger('click')
  expect(document.querySelector('.reason-panel[open]')).not.toBeNull()
  await view.setData({ show: false })
  await flushPromises()
  expect(document.querySelector('.reason-panel')).toBeNull()
})

test('桌面 Popover 支持外部点击和 Esc，宽度变化时保留当前原因', async () => {
  const view = mount(SubmissionStatus, {
    attachTo: document.body,
    props: { entry: { ...entry, reason: '需修改' }, name: '画板', label: '已退回' },
  })
  const trigger = view.get('button')
  await trigger.trigger('click')
  await flushPromises()
  const panel = document.querySelector('.el-popover.reason-panel')!
  expect(panel.querySelector('button')).toBeNull()
  expect(panel.querySelector('.el-popover__title')!.textContent).toBe('退回原因')
  panel.querySelector('p')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  await trigger.trigger('pointerdown')
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  await flushPromises()
  expect(trigger.attributes('aria-expanded')).toBe('true')
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  await flushPromises()
  expect(document.querySelector('.reason-panel')).toBeNull()
  await trigger.trigger('click')
  for (const width of [720, 721]) {
    vi.stubGlobal('innerWidth', width)
    window.dispatchEvent(new Event('resize'))
    await flushPromises()
    const selector = width === 720 ? 'dialog[open]' : '.el-popover'
    expect(document.querySelector(selector + '.reason-panel')!.textContent).toContain('需修改')
  }
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  await flushPromises()
  expect(document.querySelector('.reason-panel')).toBeNull()
  expect(document.activeElement).toBe(trigger.element)
})

test('失败时手动重试，恢复后只滚动加载，末页停止观察', async () => {
  let callback!: (list: { isIntersecting: boolean }[]) => void
  const disconnect = vi.fn()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: typeof callback) {
        callback = cb
      }
      observe() {}
      disconnect = disconnect
    },
  )
  const footer = mount(RecordFooter, {
    props: { cursor: 'more', loading: false, error: '错误', empty: false, paged: false },
  })
  await footer.get('button').trigger('click')
  await footer.setProps({ error: '' })
  expect(footer.find('button').exists()).toBe(false)
  callback([{ isIntersecting: false }])
  callback([{ isIntersecting: true }])
  expect(footer.emitted('next')).toHaveLength(2)
  await footer.setProps({ cursor: '', paged: true })
  expect(disconnect).toHaveBeenCalledOnce()
  expect(footer.text()).toBe('没有更多了')
  await footer.setProps({ paged: false })
  expect(footer.find('.record-footer').exists()).toBe(false)
})
test('取消收藏失败原位保留，确认成功才移除', async () => {
  vi.useFakeTimers()
  const { reply, request } = mockHttp()
  reply({ items: [{ id: 'a/b', ...tool }] })
  const view = mount(FavoritesPanel, { global })
  await flushPromises()
  reply({ message: '未移除' }, 503)
  await view.get('button').trigger('click')
  await flushPromises()
  expect(view.get('[role=alert]').text()).toBe('未移除')
  await vi.advanceTimersByTimeAsync(4000)
  expect(view.find('[role=alert]').exists()).toBe(false)
  expect(view.get('h3 a').text()).toBe('画板')
  reply({})
  await view.get('button').trigger('click')
  await flushPromises()
  expect(request(2)).toMatchObject({ path: '/api/tools/a%2Fb/favorite', method: 'DELETE' })
  expect(view.find('.content-card').exists()).toBe(false)
  reply({})
  await view.get('.undo-favorite button').trigger('click')
  await flushPromises()
  expect(request(3)).toMatchObject({ path: '/api/tools/a%2Fb/favorite', method: 'PUT' })
  expect(view.get('h3 a').text()).toBe('画板')
  expect(view.find('.undo-favorite').exists()).toBe(false)
})
test('投稿编辑优先回填候选，重审带版本号，删除需确认并带引号版本', async () => {
  const { reply, request, fetchMock } = mockHttp()
  reply({
    items: [
      {
        ...entry,
        visible: false,
        status: 'rejected',
        reason: '需修改',
        hiddenReason: '下架',
        candidate: { ...tool, name: '候选' },
      },
    ],
  })
  const view = mount(SubmissionsPanel, { global })
  await flushPromises()
  expect(view.text()).not.toContain('需修改')
  await view.get('.reason-trigger').trigger('click')
  await flushPromises()
  const reasons = document.querySelector('.reason-panel')!
  expect(reasons.textContent).toContain('退回原因需修改')
  expect(reasons.textContent).toContain('隐藏原因下架')
  await view.get('.reason-trigger').trigger('click')
  await flushPromises()
  expect(document.querySelector('.reason-panel')).toBeNull()
  await view.get('.link').trigger('click')
  expect(view.get('input').element.value).toBe('候选')
  await view.get('.buttonrow button[type=button]').trigger('click')
  expect(view.find('dialog').exists()).toBe(false)
  await view.get('.link').trigger('click')
  await view.get('input').setValue('新版')
  reply({})
  reply({ items: [entry] })
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(request(1)).toMatchObject({
    method: 'PUT',
    path: '/api/tools/a%2Fb',
    body: { name: '新版', revision: 4 },
  })
  expect(view.text()).toContain('已发布')
  expect(view.text()).not.toContain('展示中')
  mockConfirm().mockReturnValueOnce(false).mockReturnValue(true)
  const button = view.findAll('button').find((item) => item.text() === '删除')!
  await button.trigger('click')
  expect(fetchMock).toHaveBeenCalledTimes(3)
  reply({ message: '版本已变化' }, 409)
  await button.trigger('click')
  await flushPromises()
  expect(view.get('[role=alert]').text()).toBe('版本已变化')
  reply({})
  await button.trigger('click')
  await flushPromises()
  expect(request(4).method).toBe('DELETE')
  expect(new Headers(fetchMock.mock.calls[4][1]?.headers).get('If-Match')).toBe('"4"')
  expect(view.text()).toContain('还没有提交工具')
})
test('待审核投稿不重复强调未展示', async () => {
  const { reply } = mockHttp()
  reply({
    items: [{ ...entry, status: 'pending', visible: false, candidate: tool, approved: undefined }],
  })
  const view = mount(SubmissionsPanel, { global })
  await flushPromises()
  expect(view.text()).toContain('待审核')
  expect(view.text()).not.toContain('未展示')
  expect(view.find('.reason-trigger').exists()).toBe(false)
})
test('未展示投稿的已停用分类显示原代码', async () => {
  const { reply } = mockHttp()
  reply({ items: [{ ...entry, visible: false, candidate: { ...tool, category: 'old' } }] })
  const view = mount(SubmissionsPanel, { global })
  await flushPromises()
  expect(view.text()).toContain('old')
  expect(view.text()).toContain('未展示')
  mockConfirm().mockReturnValue(true)
  reply({})
  await view.get('.remove-submission').trigger('click')
  await flushPromises()
  expect(useSessionStore().catalogRevision).toBe(0)
})

test('个人中心删除展示中的投稿会同步工具库，退回候选时区分原版本', async () => {
  const { reply } = mockHttp()
  reply({ items: [{ ...entry, status: 'rejected', candidate: tool, reason: '补充说明' }] })
  const view = mount(SubmissionsPanel, { global })
  await flushPromises()
  expect(view.get('.status').text()).toBe('新版已退回')
  await view.get('.reason-trigger').trigger('click')
  await flushPromises()
  const panel = document.querySelector('.reason-panel')!
  expect(panel.textContent).toContain('仍展示上次发布的版本')
  expect(panel.textContent).toContain('退回原因补充说明')
  expect(panel.textContent).not.toContain('隐藏原因')
  await view.get('.reason-trigger').trigger('click')
  await flushPromises()
  mockConfirm().mockReturnValue(true)
  reply({})
  await view.get('.remove-submission').trigger('click')
  await flushPromises()
  expect(useSessionStore().catalogRevision).toBe(1)
})

test('撤销入口只在取消成功后保留六秒', async () => {
  vi.useFakeTimers()
  const { reply } = mockHttp()
  reply({ items: [{ id: 'x', ...tool }] })
  const view = mount(FavoritesPanel, { global })
  await flushPromises()
  reply({})
  await view.get('button').trigger('click')
  await flushPromises()
  expect(view.get('.undo-favorite').text()).toContain('画板')
  await vi.advanceTimersByTimeAsync(6000)
  expect(view.find('.undo-favorite').exists()).toBe(false)
})
test('区分已发布工具的待审新版与不可用稿件，缺少名称仍须确认删除', async () => {
  const { reply, fetchMock } = mockHttp()
  reply({
    items: [
      { ...entry, status: 'pending', candidate: { ...tool, name: '新版' } },
      { ...entry, id: 'missing', approved: undefined, visible: false },
    ],
  })
  const view = mount(SubmissionsPanel, { global })
  await flushPromises()
  const [pending, missing] = view.findAll('.submission')
  expect(pending.get('.status').text()).toBe('新版待审核')
  expect(pending.get('.status').attributes('title')).toContain('新版正在审核')
  expect(missing.get('.record-text').text()).toBe('稿件内容不可用')
  expect(missing.get('.submission-category').text()).toBe('—')
  expect(missing.find('.tool-icon').exists()).toBe(false)
  const confirm = mockConfirm().mockReturnValue(false)
  await missing.get('.remove-submission').trigger('click')
  await flushPromises()
  expect(confirm).toHaveBeenCalledOnce()
  expect(fetchMock).toHaveBeenCalledOnce()
})
