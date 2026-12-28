// @vitest-environment jsdom
import { choose } from '../fields'
import { test, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { setupWeb } from '../setup'
import { adminPage, response } from '../mocks/admin'
import { board, revision, toolConfig } from '../fixtures/admin'
import { sheet } from '../fixtures/ranking'
vi.mock('@/modules/github/poster/renderer', () => ({
  renderPoster: vi.fn(async () => document.createElement('canvas')),
}))
setupWeb()
test.each(['数量', '名称', '查询'])('并发新增榜单后校验%s，处理后才能保存', async (kind) => {
  let first = true
  const initial = Array.from({ length: kind === '数量' ? 19 : 1 }, (_, i) => ({
    ...board,
    id: 'board' + i,
    name: '测试' + i,
    url: board.url + i,
    order: i + 1,
  }))
  const { click, view, buttons, writes } = await adminPage('rankings', (call) => {
    if (!call.path.endsWith('tool_config')) return
    if (call.method === 'PUT' && first) {
      first = false
      return response({}, 409)
    }
    const githubBoards = [...initial]
    if (!first)
      githubBoards.push({
        ...board,
        id: 'remote',
        order: initial.length + 1,
        name: kind === '名称' ? '网盘工具榜' : '远程榜',
        url: kind === '查询' ? 'https://github.com/search?q=topic:cloud-storage' : board.url,
      })
    return response({ ...toolConfig, githubBoards, ...call.body?.value }, 200, first ? '"1"' : '"2"')
  })
  await click('＋ 新增榜单')
  await click('网盘工具榜')
  await click('应用到草稿')
  await click('保存并生效')
  expect(view.get('.admin-save [role=alert]').text()).toContain(kind === '数量' ? '最多 20' : kind)
  expect(buttons('保存并生效')[0].attributes()).toHaveProperty('disabled')
  await click('定位问题')
  await click('删除', initial.length)
  await click('保存并生效')
  expect(writes()[1].body.value.githubBoards).toHaveLength(initial.length + 1)
})
test('预设覆盖非法链接、试查不发布，切换默认模板只更新预览，取消和删除可撤回', async () => {
  let n = 0
  const { view, click, fill, confirm, writes } = await adminPage('rankings', (call) => {
    if (call.path.includes('/preview')) {
      n++
      return response({ ...sheet, partial: n === 2, items: n === 1 ? [] : sheet.items })
    }
  })
  await choose(view, 0, '序号 dev')
  await choose(view, 0, '序号 trend')
  await click('编辑')
  expect(view.find('input[type=url]').exists()).toBe(false)
  vi.mocked(fetch).mockResolvedValueOnce(response({ message: '试查频繁' }, 429))
  await click('试查预览')
  expect(view.text()).toContain('试查频繁')
  await click('试查预览')
  expect(writes()[0].body.mode).toBe('trend')
  expect(view.text()).toContain('暂无匹配仓库')
  await click('关闭')
  await click('＋ 新增榜单')
  expect(view.find('dialog .input-problem').exists()).toBe(false)
  await view.get('input[type=url]').trigger('blur')
  expect(view.get('#board-link-error').text()).toContain('仓库搜索链接')
  await fill('input[type=url]', 'https://bad.test')
  expect(view.find('dialog label .input-problem').exists()).toBe(false)
  expect(view.get('#board-link-error').text()).toContain('仓库搜索链接')
  await view.get('dialog input:not([type=url])').trigger('blur')
  expect(view.get('dialog label .input-problem').text()).toContain('榜单名称')
  await fill('dialog input:not([type=url])', '测试榜')
  expect(view.text()).toContain('仓库搜索链接，时间')
  await click('网盘工具榜')
  await click('试查预览')
  expect(view.text()).toContain('上游结果不完整')
  await click('试查预览')
  await fill('dialog .app-select', 'forest')
  const { renderPoster } = await import('@/modules/github/poster/renderer')
  expect(renderPoster).toHaveBeenLastCalledWith(expect.objectContaining({ template: 'forest' }))
  expect(writes()).toHaveLength(3)
  await click('应用到草稿')
  expect(view.findAll('.ordered-item')).toHaveLength(3)
  await click('编辑', 1)
  await fill('dialog input:not([type=url])', '新名称')
  await click('应用到草稿')
  expect(view.text()).toContain('新名称')
  confirm.mockReturnValueOnce(false)
  await click('删除')
  await click('删除')
  expect(view.findAll('.ordered-item')).toHaveLength(2)
})
test('内容按发布 ID 独立保存，冲突保留输入，加载与恢复不带配置草稿', async () => {
  let attempt = 0
  const { view, click, fill, confirm, writes, calls } = await adminPage('rankings', (call) => {
    if (!call.path.includes('/content')) return
    if (call.method === 'PUT')
      return ++attempt === 1 || attempt === 3 ? response({}, 409) : response(revision)
    if (call.path.includes('q=org%2Frepo')) {
      if (!call.path.includes('cursor'))
        return response({ items: [{ ...revision, repoId: 9 }], nextCursor: 'next' })
      return response({
        items: [
          {
            ...revision,
            repoId: null,
            usage: attempt === 1 ? '有新用途' : null,
            hidden: attempt !== 1,
            revision: 5,
          },
        ],
      })
    }
    return response({
      items: [
        revision,
        {
          ...revision,
          repoId: null,
          fullName: 'a/c',
          usage: null,
          hidden: true,
          description: '原文描述',
        },
      ],
    })
  })
  await fill('.switch input', false)
  await click('内容维护', 1)
  await fill('dialog input', 'org')
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(calls.at(-1)?.path).toBe('/admin/github/dev/content?q=org')
  await click('已改用途')
  await click('改用途')
  await click('使用原文')
  expect(view.get<HTMLInputElement>('dialog input').element.value).toBe('')
  await fill('dialog input', '保留我的输入')
  await click('独立保存')
  expect(view.text()).toContain('版本冲突')
  await click('保留输入')
  expect(writes()).toHaveLength(1)
  await click('独立保存')
  expect(writes()[1].body).toEqual({ ...revision, revision: 5, usage: '保留我的输入' })
  confirm.mockReturnValueOnce(false)
  await click('屏蔽')
  await click('屏蔽')
  await click('载入最新')
  expect(view.text()).toContain('当前选择 · 屏蔽')
  await click('使用原文')
  await click('独立保存')
  await click('已屏蔽')
  await click('改用途')
  expect(view.text()).toContain('原文描述')
  await click('取消')
  await click('恢复')
  expect(writes().at(-1)!.body.hidden).toBe(false)
  await click('关闭')
  expect(view.text()).toContain('有未保存修改')
  expect(writes().every((x) => x.path.endsWith('content'))).toBe(true)
})
test('冲突后找不到记录和普通写入失败均保留表单', async () => {
  const { click, view } = await adminPage('rankings', (call) =>
    call.path.includes('content') ? response({ items: [revision] }) : undefined,
  )
  await click('内容维护')
  await click('改用途')
  vi.mocked(fetch)
    .mockResolvedValueOnce(response({ message: '已撤下' }, 409))
    .mockResolvedValueOnce(response({ items: [] }))
  await click('独立保存')
  expect(view.text()).toContain('已撤下')
  vi.mocked(fetch).mockResolvedValueOnce(response({ message: '不可用' }, 503))
  await click('独立保存')
  expect(view.text()).toContain('不可用')
})

test('全部停用前需明确确认，跨栏目保留榜单草稿标记', async () => {
  const { view, go, fill, click, confirm, writes } = await adminPage('rankings', (call) => {
    if (call.method === 'PUT') return response({ key: 'tool_config', ...call.body.value })
  })
  await fill('.switch input', false)
  await view.findAll('.switch input')[1].setValue(false)
  await go('tools')
  expect(view.find('.dirty-dot').exists()).toBe(true)
  await go('rankings')
  confirm.mockReturnValueOnce(false)
  await click('保存并生效')
  expect(writes()).toHaveLength(0)
  await click('保存并生效')
  expect(writes()[0].body.value.githubBoards.every((x: { enabled: boolean }) => !x.enabled)).toBe(true)
  expect(view.find('.dirty-dot').exists()).toBe(false)
})

test('确认删除前重排不误删固定趋势榜', async () => {
  const { view } = await adminPage('rankings')
  const remove = view.get('.board-actions .remove').trigger('click')
  await view.get('.handle').trigger('keydown.down')
  await remove
  await flushPromises()
  expect(view.findAll('.ordered-item')).toHaveLength(1)
  expect(view.find('[aria-label="序号 trend"]').exists()).toBe(true)
  expect(view.find('.board-actions .remove').exists()).toBe(false)
})
