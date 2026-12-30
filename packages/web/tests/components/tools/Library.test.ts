// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { test, expect, vi } from 'vitest'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
import { useToolsCatalog } from '@/views/portal/tools/composables/useToolsCatalog'
import { useLibrary } from '@/views/portal/tools/composables/useLibrary'
import ToolsView from '@/views/portal/tools/ToolsView.vue'
import AppSelect from '@/components/AppSelect.vue'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import ToolComparison from '@/views/admin/review/components/ToolComparison.vue'
import { reviewItem } from '../../fixtures/moderation'
import ToolCard from '@/modules/tools/ToolCard.vue'
import SubmissionDialog from '@/modules/tools/SubmissionDialog.vue'
import { user, config } from '../../fixtures/portal'
import { tool, entry } from '../../fixtures/tools'
import { mockHttp, pendingResponse } from '../../mocks/http'
import { mountLogic, setupWeb, stubDialogs } from '../../setup'
import { nextTick } from 'vue'
setupWeb()
test('对照稿缺标签或内容时使用空值提示', async () => {
  const view = mount(ToolComparison, {
    props: { entry: { ...reviewItem, approved: { ...tool, tags: [] }, candidate: undefined } },
  })
  expect(view.text()).toContain('无')
  await view.setProps({ entry: { ...reviewItem, approved: undefined, candidate: undefined } })
  expect(view.text()).toContain('稿件内容不可用')
})
test('管理员编辑使用已发布内容，仅展示标签输入和推荐标签，保留冲突校验', async () => {
  stubDialogs()
  useSessionStore().user = { ...user, role: 'admin' }
  const view = mount(SubmissionDialog, {
    props: { entry: { ...entry, candidate: { ...tool, name: '草稿' } } },
  })
  expect(view.get('input').element.value).toBe(tool.name)
  expect(view.text()).toContain('保存修改')
  expect(view.find('.attributes').exists()).toBe(false)
  const tags = view.get<HTMLInputElement>('input[placeholder="多个标签用逗号分隔"]')
  expect(tags.element.value).toBe('图像')
  await tags.setValue('免费，付费')
  await view.get('form').trigger('submit')
  expect(view.text()).toContain('互相冲突')
  await tags.setValue('图像，部分免费')
  const { reply } = mockHttp()
  reply({ code: 'VERSION_CONFLICT' }, 409)
  reply({
    items: [
      {
        ...entry,
        revision: 9,
        approved: { ...tool, name: '新版画板' },
        candidate: { ...tool, name: '候选' },
      },
    ],
  })
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(view.get('section').text()).toContain('新版画板')
})
const row = { ...tool, id: entry.id, submittedBy: user.id, submitterName: '投稿人', isFavorite: false }
test('快捷管理按当前身份取稿，隐藏只移出一张卡片，失效游标请求刷新', async () => {
  vi.useFakeTimers()
  const http = mockHttp()
  const session = useSessionStore()
  const { state } = mountLogic(() => {
    const catalog = useToolsCatalog()
    return { catalog, ...useLibrary(catalog) }
  })
  const { catalog, select, tab, manage, changed, selected, author, close } = state
  select('favorites')
  await nextTick()
  session.login = false
  await nextTick()
  expect(tab.value).toBe('all')
  select('favorites')
  await nextTick()
  session.user = user
  session.login = false
  await nextTick()
  expect(tab.value).toBe('favorites')
  http.reply({ items: [entry] })
  await manage(entry.id, 'edit')
  expect(author.value?.id).toBe(entry.id)
  expect(http.request(0).path).toContain('/tools/mine?id=a%2Fb')
  const obsolete = pendingResponse()
  http.fetchMock.mockReturnValueOnce(obsolete.promise)
  const query = manage(entry.id, 'edit')
  catalog.keyword.value = '新关键词'
  obsolete.reply({ items: [entry] })
  await query
  expect(author.value).toBeUndefined()
  catalog.keyword.value = ''
  for (const role of ['user', 'admin'] as const) {
    session.user = { ...user, role }
    const late = pendingResponse()
    http.fetchMock.mockReturnValueOnce(late.promise)
    const reading = manage(entry.id, 'edit')
    close()
    late.reply({ items: [entry] })
    await reading
    expect(selected.value).toBeUndefined()
    expect(author.value).toBeUndefined()
  }
  const late = pendingResponse()
  http.fetchMock.mockReturnValueOnce(late.promise)
  const reading = manage(entry.id, 'edit')
  close()
  late.reply({}, 503)
  await reading
  expect(state.failure.value).toBe('')
  http.reply({ message: '请求未完成' }, 503)
  await manage(entry.id, 'edit')
  expect(state.failure.value).toContain('请求未完成')
  http.reply({ items: [] })
  await manage(entry.id, 'hide')
  expect(state.failure.value).toContain('状态已变化')
  catalog.rows.value = [row]
  catalog.total.value = 1
  const refresh = vi.spyOn(catalog, 'refresh')
  const edited = { ...tool, name: '新名称' }
  async function choose(action: 'edit' | 'hide' | 'delete') {
    http.reply({ items: [entry] })
    await manage(entry.id, action)
    expect(selected.value!.action).toBe(action)
  }
  await choose('edit')
  changed('成功', edited, true)
  expect(catalog.rows.value[0].name).toBe('新名称')
  expect(refresh).not.toHaveBeenCalled()
  await choose('edit')
  catalog.rows.value = []
  changed('更新', edited, true)
  expect(refresh).toHaveBeenCalledOnce()
  refresh.mockClear()
  catalog.rows.value = [row]
  for (const field of [catalog.keyword, catalog.selectedTags, catalog.category, catalog.sort]) {
    const original = field.value
    field.value = Array.isArray(original) ? ['name'] : 'name'
    await choose('edit')
    changed('更新', edited, true)
    expect(refresh).toHaveBeenCalled()
    refresh.mockClear()
    field.value = original
  }
  await choose('edit')
  changed('版本冲突')
  await choose('delete')
  changed('已刷新')
  await choose('hide')
  catalog.cursor.value = entry.id
  changed('已隐藏', undefined, true)
  expect(refresh).toHaveBeenCalledTimes(3)
  catalog.cursor.value = ''
  await choose('hide')
  catalog.total.value = 1
  changed('已隐藏', undefined, true)
  expect(catalog.total.value).toBe(0)
  expect(catalog.rows.value).toHaveLength(0)
  catalog.rows.value = [row]
  catalog.total.value = undefined
  await choose('delete')
  changed('已删除', undefined, true)
  expect(catalog.rows.value).toHaveLength(0)
  catalog.counts.value = [
    { category: tool.category, total: 4 },
    { category: 'other', total: 1 },
  ]
  catalog.grouped.value = true
  refresh.mockClear()
  await choose('hide')
  changed('已隐藏', undefined, true)
  expect(refresh).toHaveBeenCalledOnce()
  catalog.grouped.value = false
  for (const category of [tool.category, 'other', 'new']) {
    await choose('edit')
    changed('已修改', { ...edited, category }, true)
  }
  await choose('hide')
  changed('已隐藏', undefined, true)
  expect(catalog.counts.value).toEqual([
    { category: tool.category, total: 1 },
    { category: 'other', total: 2 },
    { category: 'new', total: 1 },
  ])
})
test('详情复制、收藏与手动复制兜底', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const view = mount(ToolCard, {
    props: {
      tool: { ...row, listedAt: '2026-12-01', publishedAt: '2026-12-05' },
      busy: false,
      selectedTags: [],
    },
    global: { stubs: { ElDialog: { template: '<div><slot/></div>' } } },
  })
  await view.get('.more').trigger('click')
  expect(view.text()).toContain('收录')
  expect(view.text()).toContain('更新')
  await view.setProps({ tool: { ...row, publishedAt: '2026-12-05' } })
  expect(view.text()).toContain('更新')
  const favorite = view.get('.detail-actions button')
  const copy = view.get('.address')
  await favorite.trigger('click')
  expect(view.emitted('favorite')).toHaveLength(1)
  await view.setProps({ saved: true })
  expect(favorite.text()).toContain('已收藏')
  const domain = new URL(row.url).hostname
  const icon = copy.get('path').attributes('d')
  expect(copy.text()).toBe(domain)
  await copy.trigger('click')
  await flushPromises()
  expect(writeText).toHaveBeenCalledWith(row.url)
  expect(copy.text()).toBe(domain)
  expect(copy.get('path').attributes('d')).not.toBe(icon)
  expect(copy.get('svg').classes()).toContain('copied')
  expect(view.get('.detail-heading [role="status"]').text()).toBe('链接已复制')
  writeText.mockRejectedValueOnce(new Error())
  await copy.trigger('click')
  await flushPromises()
  expect(view.get('.detail-heading [role="status"]').text()).toBe('')
  expect(copy.get('path').attributes('d')).toBe(icon)
  expect(copy.text()).toBe(domain)
  await view.get('.tool-detail input').trigger('focus')
  expect(view.get('.tool-detail input').element).toMatchObject({ value: row.url })
})
test('库内视图、卡片标签与管理菜单按权限区分', async () => {
  vi.useFakeTimers()
  stubDialogs()
  const session = useSessionStore()
  session.user = { ...user, role: 'admin' }
  useSiteStore().config = config
  const { reply, request } = mockHttp()
  reply({ items: [row], total: 1 })
  const view = mount(ToolsView, {
    global: {
      stubs: {
        RouterLink: { template: '<a><slot/></a>' },
        ElDropdown: { template: '<div><slot/><slot name="dropdown"/></div>' },
        ElDropdownMenu: { template: '<div><slot/></div>' },
        ElDropdownItem: { template: '<button class="command"><slot/></button>' },
      },
    },
  })
  await vi.advanceTimersByTimeAsync(2)
  expect(view.get('.result-bar').text()).toContain('共 1 个')
  expect(view.find('.command').exists()).toBe(false)
  expect(view.get('.menu-trigger').text()).toBe('管理')
  await view.get('.menu-trigger').trigger('click')
  const menu = view.findAll('.command')
  expect(menu).toHaveLength(3)
  for (const command of menu) {
    reply({ items: [] })
    await command.trigger('click')
    await flushPromises()
    expect(view.get('.retry-note').text()).toContain('状态已变化')
  }
  expect(request(1).path).toContain('/admin/tools?id=a%2Fb')
  reply({ items: [{ ...entry, submittedBy: user.id, submitterName: '作者' }] })
  await menu[0].trigger('click')
  await flushPromises()
  await vi.dynamicImportSettled()
  expect(view.get('dialog').text()).toContain('编辑工具')
  await view.get('dialog button').trigger('click')
  await flushPromises()
  view.getComponent(SuccessFeedback).vm.$emit('update:modelValue', '')
  reply({ items: [row] })
  view.getComponent(AppSelect).vm.$emit('update:modelValue', 'name')
  await vi.advanceTimersByTimeAsync(2)
  reply({ items: [] })
  await view.get('.command').trigger('click')
  await flushPromises()
  reply({ items: [row] })
  await view.get('.retry-note button').trigger('click')
  await vi.advanceTimersByTimeAsync(2)
  reply({ items: [row] })
  const scroll = vi.fn()
  view.get('.filter-block').element.scrollIntoView = scroll
  await view.get('.tag-list button').trigger('click')
  expect(scroll).toHaveBeenCalledWith({ block: 'nearest' })
  await vi.advanceTimersByTimeAsync(5)
  expect(view.get('.tags').text()).toContain('图像')
  expect(view.get('.tag-list button').attributes('aria-pressed')).toBe('true')
  expect(view.find('.tag-list button svg').exists()).toBe(false)
  useSiteStore().config = { ...config, tools: { ...config.tools, suggestedTags: ['开源'] } }
  await nextTick()
  expect(view.get('.tags').text()).toContain('图像')
  reply({ items: [row] })
  await view.get('.result-bar .link').trigger('click')
  await vi.advanceTimersByTimeAsync(5)
  const tabs = view.findAll('.library-tabs button')
  reply({ items: [] })
  await tabs[1].trigger('click')
  await flushPromises()
  await view.get('.personal button').trigger('click')
  reply({ items: [entry] })
  await tabs[2].trigger('click')
  await flushPromises()
  await view.get('.submission button').trigger('click')
  reply({ ...entry, approved: tool })
  reply({ items: [] })
  reply({ items: [row] })
  await view.get('.tool-editor form').trigger('submit')
  await flushPromises()
  await vi.advanceTimersByTimeAsync(2)
  expect(view.find('.personal button').exists()).toBe(false)
  await view.get('.subhead button').trigger('click')
  expect(view.find('.tool-editor').exists()).toBe(true)
  const editor = view.getComponent(SubmissionDialog)
  expect(editor.text()).toContain('直接发布')
  reply({ items: [row] })
  editor.vm.$emit('saved', { ...entry, status: 'approved', visible: true })
  await vi.advanceTimersByTimeAsync(5)
  expect(view.text()).toContain('工具已发布')
  expect(tabs[0].attributes('aria-pressed')).toBe('true')
  await view.get('.subhead button').trigger('click')
  await view.getComponent(SubmissionDialog).vm.$emit('close')
  reply({ items: [] })
  await tabs[0].trigger('click')
  session.user = { ...user, id: 'new' }
  await vi.advanceTimersByTimeAsync(5)
  expect(view.find('.catalog-empty .link').exists()).toBe(false)
  await view.get('.subhead button').trigger('click')
  expect(view.find('.tool-editor').exists()).toBe(true)
})

test('投稿人只能直接编辑自己的卡片', async () => {
  vi.useFakeTimers()
  stubDialogs()
  useSessionStore().user = user
  useSiteStore().config = config
  const { reply, request } = mockHttp()
  reply({ items: [row, { ...row, id: 'other', submittedBy: 'other' }], total: 2 })
  const view = mount(ToolsView, { global: { stubs: { RouterLink: true } } })
  await vi.advanceTimersByTimeAsync(2)
  expect(view.findAll('[title="编辑工具"]')).toHaveLength(1)
  expect(view.get('[title="编辑工具"]').text()).toBe('编辑')
  reply({ items: [entry] })
  await view.get('[title="编辑工具"]').trigger('click')
  await flushPromises()
  expect(request(1).path).toContain('/tools/mine?id=a%2Fb')
})
