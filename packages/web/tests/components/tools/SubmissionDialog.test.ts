// @vitest-environment jsdom
import { choose, mockConfirm } from '../../fields'
import { mount, flushPromises } from '@vue/test-utils'
import { test, expect, vi, beforeEach } from 'vitest'
import { setupWeb, stubDialogs } from '../../setup'
import { mockHttp, pendingResponse } from '../../mocks/http'
import { config } from '../../fixtures/portal'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'
import SubmissionDialog from '@/modules/tools/SubmissionDialog.vue'
import ToolFields from '@/modules/tools/ToolFields.vue'
import { tool, entry } from '../../fixtures/tools'

setupWeb()
beforeEach(() => {
  stubDialogs()
  useSiteStore().config = config
})

test('候选缺省回填线上版本，服务端判重后保留草稿并聚焦网址', async () => {
  const { reply, fetchMock } = mockHttp()
  const view = mount(SubmissionDialog, { attachTo: document.body, props: { entry } })
  expect(view.get('input').element.value).toBe('画板')
  await view.getComponent(ToolFields).vm.focusInvalid()
  expect(document.activeElement).toBe(view.get('input[type=url]').element)
  for (const fields of [{ url: '网址重复' }, undefined]) {
    reply({ message: '请检查网址', code: 'TOOL_DUPLICATE', fields }, 409)
    await view.get('form').trigger('submit')
    await flushPromises()
    expect(view.get('[role=alert]').text()).toBe(fields?.url || '请检查网址')
    await view.get('textarea').setValue('新的说明')
    expect(view.get('button[type=submit]').attributes()).toHaveProperty('disabled')
    const requests = fetchMock.mock.calls.length
    await view.get('form').trigger('submit')
    expect(fetchMock).toHaveBeenCalledTimes(requests)
    expect(view.get('[role=alert]').text()).toBe(fields?.url || '请检查网址')
    expect(document.activeElement).toBe(view.get('input[type=url]').element)
    await view.get('input[type=url]').setValue('https://example.org/' + (fields ? 'a' : 'b'))
    expect(view.find('[role=alert]').exists()).toBe(false)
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
  await choose(view, tool.category)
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
test('草稿校验与放弃确认，标签可切换，输入法回车不提交', async () => {
  const { fetchMock } = mockHttp()
  const view = mount(SubmissionDialog, { props: { entry } })
  const unload = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
  expect(unload()).toBe(true)
  const field = view.get('input[placeholder*=标签]')
  await view.get('.suggestions button').trigger('click')
  await field.trigger('keydown', { key: 'Enter' })
  expect((field.element as HTMLInputElement).value).toBe('')
  expect(view.get('#description-count').text()).toBe('2 / 160')
  await view.get('.suggestions button').trigger('click')
  await field.trigger('keydown', { key: 'Enter', isComposing: true })
  expect((field.element as HTMLInputElement).value).toBe('图像')
  await field.trigger('keydown', { key: 'Enter' })
  expect((field.element as HTMLInputElement).value).toBe('图像，')
  await field.trigger('blur')
  expect((field.element as HTMLInputElement).value).toBe('图像')
  await view.get('input[type=url]').setValue('ftp://example.org')
  await view.get('form').trigger('submit')
  expect(view.text()).toContain('HTTPS')
  expect(fetchMock).not.toHaveBeenCalled()
  expect(unload()).toBe(false)
  mockConfirm().mockReturnValueOnce(false).mockReturnValue(true)
  const cancel = view.get('.buttonrow button')
  await cancel.trigger('click')
  await flushPromises()
  expect(view.emitted('close')).toBeUndefined()
  await cancel.trigger('click')
  await flushPromises()
  expect(view.emitted('close')).toHaveLength(1)
})
test('版本冲突按投稿 ID 一次取得最新稿，不自动覆盖或再次提交', async () => {
  const { request, reply, fetchMock } = mockHttp()
  const view = mount(SubmissionDialog, { props: { entry } })
  await view.get('input').setValue('保留我的输入')
  reply({ code: 'VERSION_CONFLICT' }, 409)
  reply({ items: [{ ...entry, revision: 7, candidate: { ...tool, name: '新版本' } }] })
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(request(1).path).toBe('/api/tools/mine?id=a%2Fb')
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(view.text()).toContain('新版本')
  expect(view.get('input').element.value).toBe('保留我的输入')
})
test('冲突比对期间关闭弹窗会取消查询，不处理迟到的最新稿', async () => {
  const { reply, fetchMock, request } = mockHttp()
  const view = mount(SubmissionDialog, { props: { entry } })
  const slow = pendingResponse()
  reply({ code: 'VERSION_CONFLICT' }, 409)
  fetchMock.mockReturnValueOnce(slow.promise)
  await view.get('form').trigger('submit')
  await flushPromises()
  const signal = request(1).signal
  view.unmount()
  expect(signal?.aborted).toBe(true)
  slow.reply({ items: [{ ...entry, revision: 7 }] })
  await flushPromises()
  expect(view.emitted('saved')).toBeUndefined()
})

test('冲突比对失败可重试，按 ID 读取本人最新版本，保留输入再主动提交', async () => {
  const { request, reply } = mockHttp()
  const view = mount(SubmissionDialog, { props: { entry } })
  await view.get('input').setValue('本地稿')
  const send = async () => {
    await view.get('form').trigger('submit')
    await flushPromises()
  }
  reply({ code: 'VERSION_CONFLICT' }, 409)
  reply({ message: '读取失败' }, 503)
  await send()
  expect(view.text()).toContain('读取失败')
  reply({ code: 'VERSION_CONFLICT' }, 409)
  reply({ items: [{ ...entry, revision: 7, candidate: { ...tool, name: '他处修改' } }] })
  await send()
  expect(view.text()).toContain('他处修改')
  await send()
  await view.get('section button').trigger('click')
  reply({})
  await send()
  expect(request(4).body).toMatchObject({ name: '本地稿', revision: 7 })
})
test('幂等冲突停止重放，失效需登录，卸载后不处理旧回包', async () => {
  const { reply, fetchMock } = mockHttp()
  const view = mount(SubmissionDialog, { props: { entry } })
  for (const [code, status] of [
    ['IDEMPOTENCY_CONFLICT', 409],
    ['LOGIN_REQUIRED', 401],
  ] as const) {
    reply({ code, message: code }, status)
    await view.get('form').trigger('submit')
    await flushPromises()
    expect(view.text()).toContain(code)
  }
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  await view.get('form').trigger('submit')
  view.unmount()
  slow.reply({}, 503)
  await flushPromises()
  expect(view.emitted('saved')).toBeUndefined()
})
test('断网保留草稿，关闭后的成功不跳转', async () => {
  const { fetchMock } = mockHttp()
  fetchMock.mockRejectedValueOnce(Error('offline'))
  const view = mount(SubmissionDialog, { props: { entry } })
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(view.text()).toContain('网络异常')
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  await view.get('form').trigger('submit')
  view.unmount()
  slow.reply({})
  await flushPromises()
  expect(view.emitted('saved')).toBeUndefined()
})
test('其他分类提示说明用途，采纳积分取自当前站点', async () => {
  useSiteStore().config = {
    ...config,
    points: { signin: 1, detailUnlockCost: 1, toolApproved: 8 },
    tools: { ...config.tools, categories: [{ code: 'other', label: '其他' }] },
  }
  const view = mount(SubmissionDialog)
  await choose(view, 'other')
  expect(view.get('textarea').attributes('placeholder')).toContain('说明工具用途')
  expect(view.text()).toContain('首次采纳 +8')
  for (const role of ['admin', 'super_admin'] as const) {
    useSessionStore().user = { id: 'admin', nickname: '管理员', role }
    await flushPromises()
    expect(view.text()).not.toContain('首次采纳')
    expect(view.text()).toContain('直接发布')
    expect(view.text()).not.toContain('提交审核')
  }
})
