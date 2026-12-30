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

test('隐藏原因靠近窗口底部时向上展示，关闭、离开缓存页后释放浮层', async () => {
  const view = mount({
    components: { SubmissionStatus },
    data: () => ({ show: true, row: { ...entry, visible: false, hiddenReason: '链接失效' } }),
    template: `<KeepAlive>
      <SubmissionStatus v-if="show" :entry="row" name="画板" label="未展示" />
    </KeepAlive>`,
  })
  const trigger = view.get('button')
  const rect = vi.spyOn(trigger.element, 'getBoundingClientRect')
  rect.mockReturnValue(new DOMRect(0, innerHeight - 40, 80, 40))
  await trigger.trigger('click')
  const panel = document.querySelector<HTMLDialogElement>('.reason-panel')!
  expect(panel.open).toBe(true)
  expect(panel.querySelector('h3')!.textContent).toBe('隐藏原因')
  expect(panel.style.getPropertyValue('--anchor-y')).toBe(innerHeight - 46 + 'px')
  rect.mockReturnValue(new DOMRect(0, 10, 80, 40))
  window.dispatchEvent(new Event('resize'))
  expect(panel.style.getPropertyValue('--anchor-y')).toBe('56px')
  panel.querySelector('button')!.click()
  expect(panel.open).toBe(false)
  panel.dispatchEvent(new Event('close'))
  await flushPromises()
  await trigger.trigger('click')
  document.querySelector<HTMLDialogElement>('.reason-panel')!.click()
  expect(document.querySelector('.reason-panel[open]')).toBeNull()
  document.querySelector('.reason-panel')!.dispatchEvent(new Event('close'))
  await flushPromises()
  await trigger.trigger('click')
  expect(document.querySelector('.reason-panel[open]')).not.toBeNull()
  await view.setData({ show: false })
  await flushPromises()
  expect(document.querySelector('.reason-panel')).toBeNull()
})

test('失败重试、手动翻页和滚动加载均发送 next，离开时停止观察', async () => {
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
    props: { cursor: 'more', loading: false, error: '错误', empty: false },
  })
  await footer.get('button').trigger('click')
  await footer.setProps({ error: '' })
  await footer.get('button').trigger('click')
  callback([{ isIntersecting: false }])
  callback([{ isIntersecting: true }])
  expect(footer.emitted('next')).toHaveLength(3)
  await footer.setProps({ cursor: '' })
  expect(disconnect).toHaveBeenCalledOnce()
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
  expect(view.get('a').text()).toBe('画板')
  reply({})
  await view.get('button').trigger('click')
  await flushPromises()
  expect(request(2)).toMatchObject({ path: '/api/tools/a%2Fb/favorite', method: 'DELETE' })
  expect(view.find('.content-card').exists()).toBe(false)
  reply({})
  await view.get('.undo-favorite button').trigger('click')
  await flushPromises()
  expect(request(3)).toMatchObject({ path: '/api/tools/a%2Fb/favorite', method: 'PUT' })
  expect(view.get('a').text()).toBe('画板')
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
  const reasons = document.querySelector('.reason-panel')!
  expect(reasons.textContent).toContain('退回原因需修改')
  expect(reasons.textContent).toContain('隐藏原因下架')
  reasons.dispatchEvent(new Event('close'))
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
  const panel = document.querySelector('.reason-panel')!
  expect(panel.textContent).toContain('仍展示上次发布的版本')
  expect(panel.textContent).toContain('退回原因补充说明')
  expect(panel.textContent).not.toContain('隐藏原因')
  panel.dispatchEvent(new Event('close'))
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
