// @vitest-environment jsdom
import { test, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import FormDialog from '@/modules/admin/FormDialog.vue'
import PageStatus from '@/modules/admin/PageStatus.vue'
import { setupWeb, stubDialogs } from '../../setup'
setupWeb()
test('提交时按 Esc 不能关闭弹窗，解除锁定后可关闭', async () => {
  stubDialogs()
  const modal = mount(FormDialog, { props: { title: '编辑', busy: true } })
  const leave = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
  expect(leave()).toBe(false)
  await modal.get('dialog').trigger('cancel')
  expect(modal.emitted('close')).toBeUndefined()
  await modal.setProps({ busy: false })
  expect(leave()).toBe(true)
  await modal.setProps({ dirty: true })
  expect(leave()).toBe(false)
  await modal.setProps({ dirty: false })
  await modal.get('dialog').trigger('cancel')
  expect(modal.emitted('close')).toHaveLength(1)
})
test('加载出错可重试，末页空数据有明确提示', async () => {
  const status = mount(PageStatus, {
    props: { error: '断网', cursor: '', loading: false, empty: true, paged: false },
  })
  expect(status.get('button').text()).toBe('重试')
  await status.get('button').trigger('click')
  expect(status.emitted('next')).toHaveLength(1)
  await status.setProps({ error: '' })
  expect(status.text()).toContain('暂无记录')
  await status.setProps({ empty: false })
  expect(status.find('.page-status').exists()).toBe(false)
  await status.setProps({ paged: true })
  expect(status.text()).toBe('没有更多了')
})
