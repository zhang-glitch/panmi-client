// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { test, expect, vi, beforeEach } from 'vitest'
import { setupWeb, stubDialogs } from '../../setup'
import { mockHttp, pendingResponse } from '../../mocks/http'
import { config } from '../../fixtures/portal'
import { useSiteStore } from '@/stores/site'
import SubmissionDialog from '@/views/account/SubmissionDialog.vue'
import SubmissionsPanel from '@/views/account/SubmissionsPanel.vue'
import FavoritesPanel from '@/views/account/FavoritesPanel.vue'
import RecordFooter from '@/views/account/RecordFooter.vue'

setupWeb()
beforeEach(() => {
  stubDialogs()
  useSiteStore().config = config
})
const tool = {
  name: '画板',
  url: 'https://example.test/',
  description: '画图',
  category: 'pic',
  tags: ['图像'],
}
const entry = {
  id: 'a/b',
  revision: 4,
  approved: tool,
  createdAt: '2026-02-01T00:00:00Z',
  visible: true,
  status: 'approved' as const,
}
const global = { stubs: { RouterLink: true } }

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
  const { reply, request } = mockHttp()
  reply({ items: [{ id: 'a/b', ...tool }] })
  const view = mount(FavoritesPanel, { global })
  await flushPromises()
  reply({ message: '未移除' }, 503)
  await view.get('button').trigger('click')
  await flushPromises()
  expect(view.get('[role=alert]').text()).toBe('未移除')
  expect(view.get('a').text()).toBe('画板')
  reply({})
  await view.get('button').trigger('click')
  await flushPromises()
  expect(request(2)).toMatchObject({ path: '/api/tools/a%2Fb/favorite', method: 'DELETE' })
  expect(view.find('.tool').exists()).toBe(false)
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
  expect(view.text()).toContain('需修改')
  await view.get('.link').trigger('click')
  expect(view.get('input').element.value).toBe('候选')
  await view.get('button[type=button]').trigger('click')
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
  expect(view.text()).toContain('展示中')
  vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true)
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
test('候选缺省回填线上版本，服务端判重后保留草稿并聚焦网址', async () => {
  const { reply } = mockHttp()
  const view = mount(SubmissionDialog, { attachTo: document.body, props: { entry } })
  expect(view.get('input').element.value).toBe('画板')
  for (const fields of [{ url: '网址重复' }, undefined]) {
    reply({ message: '请检查网址', code: 'TOOL_DUPLICATE', fields }, 409)
    await view.get('form').trigger('submit')
    await flushPromises()
    expect(view.get('[role=alert]').text()).toBe(fields?.url || '请检查网址')
    expect(document.activeElement).toBe(view.get('input[type=url]').element)
  }
  await view.get('dialog').trigger('close')
  expect(view.emitted('close')).toHaveLength(1)
})
test('新投稿去重标签，网络失败重试沿用原键，编辑后换键，忙碌时禁止再次提交和取消', async () => {
  const { reply, request, fetchMock } = mockHttp()
  const view = mount(SubmissionDialog)
  const form = view.get('form')
  await form.trigger('submit')
  expect(fetchMock).not.toHaveBeenCalled()
  await view.get('input').setValue('画板')
  await view.get('input[type=url]').setValue(tool.url)
  await view.get('select').setValue(tool.category)
  await view.get('textarea').setValue('画图')
  await view.get('input[placeholder*=标签]').setValue(' 图像，图像, ')
  reply({ message: '请重试' }, 503)
  reply({}, 503)
  await form.trigger('submit')
  await flushPromises()
  expect(view.get('[role=alert]').text()).toBe('请重试')
  await form.trigger('submit')
  await flushPromises()
  expect(request(0)).toMatchObject({ body: tool, path: '/api/tools', method: 'POST' })
  expect(request(0).key).toBeTruthy()
  expect(request(1).key).toBe(request(0).key)
  await view.get('textarea').setValue('改版')
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  await form.trigger('submit')
  await form.trigger('submit')
  const cancel = new Event('cancel', { cancelable: true })
  view.element.dispatchEvent(cancel)
  expect(cancel.defaultPrevented).toBe(true)
  slow.reply({})
  await flushPromises()
  expect(request(2).key).not.toBe(request(1).key)
  expect(fetchMock).toHaveBeenCalledTimes(3)
  expect(view.emitted('saved')).toHaveLength(1)
})
