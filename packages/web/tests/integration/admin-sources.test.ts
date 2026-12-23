// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils'
import { choose } from '../fields'
import { test, expect, vi } from 'vitest'
import { setupWeb } from '../setup'
import { adminPage, response } from '../mocks/admin'
import { catalog, searchConfig } from '../fixtures/admin'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
setupWeb()
test('下架项可停不可启，过滤与批量修改范围一致，自定义标识去重且可删除', async () => {
  const { view, click, confirm, fill, writes } = await adminPage('sources')
  expect(view.text()).toContain('已跳过')
  await click('不可用')
  const batch = (index: number) => view.findAll('.bulk button')[index]
  expect(batch(1).get('span').text()).toBe('1')
  await batch(1).trigger('click')
  await flushPromises()
  expect(view.get('[aria-label=lost]').attributes()).toHaveProperty('disabled')
  expect(view.get('.bulk button').attributes()).toHaveProperty('disabled')
  await click('已停用')
  await fill('.filter input', 'mine')
  expect(view.findAll('[data-panel=channels] .admin-entry')).toHaveLength(1)
  confirm.mockReturnValueOnce(false)
  expect(batch(0).get('span').text()).toBe('1')
  await batch(0).trigger('click')
  await flushPromises()
  expect(batch(0).get('span').text()).toBe('1')
  await batch(0).trigger('click')
  await flushPromises()
  await click('参与搜索')
  await click('全部')
  await click('＋ 新增频道')
  await fill('[aria-label="频道标识"]', 'MAIN')
  expect(view.text()).toContain('标识已存在')
  await fill('[aria-label="频道标识"]', 'Study')
  await view.get('form').trigger('submit')
  expect((view.get('[aria-label=Study]').element as HTMLInputElement).checked).toBe(false)
  confirm.mockReturnValueOnce(false)
  await click('删除', 1)
  await click('删除', 1)
  expect(view.find('[aria-label=Study]').exists()).toBe(false)
  await click('保存并生效')
  expect(writes()[0].body.value.channels.map((x: any) => x.enabled)).toEqual([true, false, true])
})
test('插件参数仅回传环境引用，网盘筛选期间禁止排序', async () => {
  const { view, click, fill, writes } = await adminPage('sources')
  await view.get('.source-segments button:nth-child(2)').trigger('click')
  await fill('input[type=number]', '5')
  await fill('.app-select', 'desc')
  await choose(view, '', 2)
  await choose(view, 'env:PANMI_PLUGIN_AIPAN_PROXY', 3)
  await fill('[aria-label=cyg]', true)
  await view.get('.source-segments button:nth-child(3)').trigger('click')
  await fill('[data-panel=panTypes] .filter input', '盘')
  expect(view.get('.handle').attributes()).toHaveProperty('disabled')
  await fill('[data-panel=panTypes] .filter input', '')
  await fill('[aria-label="乙盘"]', false)
  await view.get('.handle').trigger('keydown.down')
  await click('保存并生效')
  const body = writes()[0].body.value
  expect(body.plugins[0].options).toEqual({ page: '5', order: 'desc' })
  expect(body.plugins[1].options).toEqual({ proxy: 'env:PANMI_PLUGIN_AIPAN_PROXY' })
  expect(body.panTypes.map((x: any) => x.code)).toEqual(['a', 'b'])
})
test('首次无目录和预览失败可恢复，确认同步或回退使用预览独立版本', async () => {
  let count = 0
  const { view, click, confirm, fill, writes } = await adminPage('sources', (call) => {
    if (call.path === '/admin/search-catalog') {
      if (call.method === 'POST')
        return call.body.reason === '过期'
          ? response({ message: '请重新预览' }, 409)
          : response(searchConfig)
      count++
      if (count === 1) return response({ message: '目录不可用' }, 503)
      if (count === 2) return response({ ...catalog, currentVersion: null, syncedAt: null })
      return response(catalog, 200, '"preview"')
    }
  })
  expect(view.text()).toContain('目录不可用')
  await click('检查更新')
  expect(view.text()).toContain('尚未同步')
  await click('关闭')
  await click('检查更新')
  expect(view.text()).toContain('同名冲突')
  await fill('dialog input', '过期')
  confirm.mockReturnValueOnce(false)
  await click('确认同步')
  expect(writes()).toHaveLength(0)
  await click('确认同步')
  expect(view.text()).toContain('请重新预览')
  await click('关闭')
  await click('检查更新')
  await fill('dialog input', '导入')
  await click('确认同步')
  expect(writes()[1].headers.get('If-Match')).toBe('"preview"')
  expect(writes()[1].body).toEqual({ token: 'token', reason: '导入', action: 'sync' })
  await click('检查更新')
  await fill('dialog input', '恢复')
  await click('回退')
  expect(writes()[2].body.action).toBe('rollback')
})

test('长频道列表分页、新增后定位末页、待添加提示定位和撤销，版本号复制可降级', async () => {
  const channels = Array.from({ length: 17 }, (_, i) => ({
    id: 'test_' + i,
    name: '示例' + i,
    enabled: true,
  }))
  const { view, click, fill, writes } = await adminPage('sources', (call) => {
    if (call.path.endsWith('/search_config')) return response({ ...searchConfig, channels })
  })
  const writeText = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await view.get('[aria-label=复制版本号]').trigger('click')
  await flushPromises()
  expect(view.text()).toContain('请手动复制版本号 old')
  await view.get('[aria-label=复制版本号]').trigger('click')
  await flushPromises()
  expect(writeText).toHaveBeenCalledWith('old')
  expect(view.text()).not.toContain('请手动复制版本号')
  await click('下一页')
  expect(view.get('.source-pages').text()).toContain('2 / 2')
  await click('上一页')
  await click('＋ 新增频道')
  await fill('[aria-label=频道标识]', 'next')
  await view.get('.source-segments button:nth-child(2)').trigger('click')
  await view.get('.save-state .link').trigger('click')
  expect(view.get('[data-panel=channels]').attributes('style') || '').not.toContain('display: none')
  await click('取消添加')
  await click('＋ 新增频道')
  await fill('[aria-label=频道标识]', 'extra')
  await click('撤销修改')
  expect(view.find('.admin-save').exists()).toBe(false)
  if (!view.find('.pending-entry').exists()) await click('＋ 新增频道')
  await fill('[aria-label=频道标识]', 'last')
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(view.get('.source-pages').text()).toContain('2 / 2')
  await fill('.filter input', 'test_2')
  expect(view.find('.source-pages').exists()).toBe(false)
  expect(writes()).toHaveLength(0)
})

test('初次目录加载未结束时重复确认配置不重复请求目录', async () => {
  let finish!: (reply: Response) => void
  const wait = new Promise<Response>((resolve) => {
    finish = resolve
  })
  const { click, calls, view } = await adminPage('sources', (c) => {
    if (c.path === '/admin/search-catalog') return wait
  })
  await click('重新确认')
  expect(calls.filter((c) => c.path === '/admin/search-catalog')).toHaveLength(1)
  finish(response(catalog))
  await flushPromises()
  expect(view.text()).toContain('复制版本号')
  view.getComponent(ConfigPanel).vm.$emit('reveal', view.get('.catalog-info').element)
  await flushPromises()
  expect(view.get('[data-panel=channels]').attributes('style') || '').not.toContain('display: none')
})
