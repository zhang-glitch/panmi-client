// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, test, vi, beforeEach } from 'vitest'
import { setupWeb } from '../../setup'
import { sheet, repo } from '../../fixtures/ranking'
import { renderPoster } from '@/modules/github/poster/renderer'
import { templates, type Template } from '@/modules/github/ranking'
import RankingPoster from '@/modules/github/RankingPoster.vue'
import RankingList from '@/views/portal/github/components/RankingList.vue'
import RankingActions from '@/views/portal/github/components/RankingActions.vue'
setupWeb()
const fillText = vi.fn()
const decode = vi.fn()
beforeEach(() => {
  fillText.mockClear()
  decode.mockReset().mockResolvedValue(undefined)
  vi.stubGlobal(
    'Image',
    class {
      width = 1080
      height = 1440
      naturalWidth = 1280
      decode = decode
    },
  )
  vi.stubGlobal('Path2D', class {})
  Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true })
  const ctx = new Proxy(
    {
      fillText,
      measureText: (s: string) => ({
        width: s.length * 12,
        actualBoundingBoxAscent: 20,
        actualBoundingBoxDescent: 2,
      }),
      createLinearGradient: () => ({ addColorStop: vi.fn() }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? vi.fn() },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  )
})
test('按模板绘制 1、3、10 项，固定行高、名次、头像和指标', async () => {
  const heights = [3540, 3480, 3360, 3690, 3300, 3510, 3480, 3690, 3570, 3510]
  for (const [i, template] of (Object.keys(templates) as Template[]).entries()) {
    for (const size of [1, 3, 10]) {
      const items = Array.from({ length: size }, (_, n) => ({
        ...repo,
        avatarUrl: n ? null : '/avatar',
        name: n ? '长'.repeat(120) : 'board',
      }))
      const canvas = await renderPoster({ ...sheet, template, items })
      expect(canvas.width).toBe(1620)
      expect(canvas.height).toBe(heights[i] - (10 - size) * 210)
    }
  }
  await renderPoster({ ...sheet, mode: 'new', start: '2026-12-01', end: '2026-12-07' })
  const texts = fillText.mock.calls.map((c) => c[0])
  expect(texts).toEqual(expect.arrayContaining(['+7', '总 123,456', 'A', '用途', '123,456']))
})
test('跨域头像超时回退首字母，绘制失败可重试，换版后丢弃旧任务', async () => {
  vi.useFakeTimers()
  decode
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(null)
    .mockReturnValueOnce(new Promise(() => {}))
  const view = mount(RankingPoster, { props: { data: sheet } })
  expect(view.vm.currentCanvas(sheet)).toBeUndefined()
  await vi.advanceTimersByTimeAsync(6000)
  expect(view.get('canvas').attributes('height')).toBe('1650')
  expect(view.vm.currentCanvas(view.props('data')!)).toBe(view.get('canvas').element)
  expect(view.vm.currentCanvas({ ...sheet })).toBeUndefined()
  expect(fillText.mock.calls.some((c) => c[0] === 'A')).toBe(true)
  fillText.mockImplementationOnce(() => {
    throw new Error('canvas')
  })
  await view.setProps({ data: { ...sheet, template: 'paper' } })
  await flushPromises()
  expect(view.text()).toContain('绘制失败')
  expect(view.find('.brand-loading').exists()).toBe(false)
  await view.get('button').trigger('click')
  await flushPromises()
  expect(view.get('canvas').attributes('height')).toBe('1590')
  for (const failure of [false, true]) {
    if (failure) decode.mockReturnValueOnce(new Promise(() => {}))
    else
      decode
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockReturnValueOnce(new Promise(() => {}))
    await view.setProps({ data: { ...sheet, template: 'cloud' } })
    expect(view.vm.currentCanvas(view.props('data')!)).toBeUndefined()
    expect(view.find('.brand-loading').exists()).toBe(false)
    expect(view.find('canvas').exists()).toBe(true)
    await view.setProps({ data: { ...sheet, template: 'code' } })
    await vi.advanceTimersByTimeAsync(6000)
    expect(view.get('canvas').attributes('height')).toBe('1680')
  }
})
test('列表保留仓库原序与链接，头像错误回退', async () => {
  const list = mount(RankingList, { props: { data: sheet } })
  expect(list.get('a').attributes('target')).toBe('_blank')
  await list.get('img').trigger('error')
  expect(list.get('b').text()).toBe('A')
  expect(list.text()).toContain('总 123456')
})
test('复制失败可手选，导出失败可重试，禁用不完整数据', async () => {
  const view = mount(RankingActions, { props: { data: sheet } })
  const writeText = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValue(null)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await view.get('.quiet').trigger('click')
  await flushPromises()
  await view.get('textarea').trigger('focus')
  expect(view.get('textarea').element.selectionEnd).toBe(view.get('textarea').element.value.length)
  await view.get('.quiet').trigger('click')
  await flushPromises()
  expect(view.text()).not.toContain('已复制')
  expect(view.get('.quiet').attributes('aria-label')).toContain('已复制')
  expect(view.find('textarea').exists()).toBe(false)
  const blob = vi
    .spyOn(HTMLCanvasElement.prototype, 'toBlob')
    .mockImplementationOnce((cb) => cb(null))
    .mockImplementation((cb) => cb(new Blob()))
  await view.get('.primary').trigger('click')
  await flushPromises()
  expect(view.text()).toContain('生成失败')
  const revokeObjectURL = vi.fn()
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = () => 'blob:png'
      static revokeObjectURL = revokeObjectURL
    },
  )
  vi.useFakeTimers()
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  await view.get('.primary').trigger('click')
  await flushPromises()
  expect(click).toHaveBeenCalledOnce()
  expect(blob).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(30000)
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:png')
  await view.setProps({ data: { ...sheet, partial: true } })
  expect(view.get('.quiet').attributes('disabled')).toBeDefined()
})
test('搜索榜暴露查询 API 链接并保留时区转义', () => {
  const api = 'https://api.github.com/search/repositories?q=created%3A%2B08%3A00'
  const actions = mount(RankingActions, {
    props: { data: { ...sheet, mode: 'active', links: { web: 'https://github.com/search', api } } },
  })
  expect(actions.get('a:last-child').attributes('href')).toBe(api)
  const apiOnly = mount(RankingActions, {
    props: { data: { ...sheet, mode: 'active', links: { web: '', api } } },
  })
  expect(apiOnly.findAll('.source-links a')).toHaveLength(1)
})

test('十种模板在缺少底图和笔触时均可绘制，保留标题、名次与数据', async () => {
  decode.mockRejectedValue(new Error('404'))
  for (const template of Object.keys(templates) as Template[]) {
    fillText.mockClear()
    const canvas = await renderPoster({ ...sheet, template })
    expect(canvas.width).toBe(1620)
    const labels = fillText.mock.calls.map(([s]) => s)
    expect(labels).toEqual(expect.arrayContaining([sheet.name, 'board', '+7']))
  }
})

test('旧模板绘制延迟失败不会移除新画布', async () => {
  const renderer = await import('@/modules/github/poster/renderer')
  let fail!: (reason: Error) => void
  vi.spyOn(renderer, 'renderPoster').mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        fail = reject
      }),
  )
  const view = mount(RankingPoster, { props: { data: sheet } })
  await view.setProps({ data: { ...sheet, template: 'paper' } })
  await flushPromises()
  const current = view.get('canvas').element
  fail(Error('旧画布不可用'))
  await flushPromises()
  expect(view.get('canvas').element).toBe(current)
  expect(view.find('[role=alert]').exists()).toBe(false)
})
