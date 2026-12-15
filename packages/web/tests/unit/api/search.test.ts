import { afterEach, expect, test, vi } from 'vitest'
import { getSuggestions, searchResources } from '@/api/search'

afterEach(() => vi.unstubAllGlobals())

test('网盘多选按重复参数传输，游标和特殊字符保持原值', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ items: [] }))
  vi.stubGlobal('fetch', fetchMock)
  const { signal } = new AbortController()
  await searchResources(
    { keyword: 'C++ & Vue', range: 'week', sort: 'relevance', type: ['quark', 'baidu'] },
    'page+/=',
    signal,
  )
  const [path, options] = fetchMock.mock.calls[0]
  const url = new URL(String(path), 'https://panmi.test')
  expect(url.pathname).toBe('/api/search')
  expect(url.searchParams.getAll('type')).toEqual(['quark', 'baidu'])
  expect(url.searchParams.get('keyword')).toBe('C++ & Vue')
  expect(url.searchParams.get('cursor')).toBe('page+/=')
  expect(options?.signal).toBe(signal)
})

test('联想词按单个参数编码，取消信号传给请求层', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ items: ['C++'] }))
  vi.stubGlobal('fetch', fetchMock)
  const { signal } = new AbortController()
  expect(await getSuggestions('C++', signal)).toEqual({ items: ['C++'] })
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/search/suggest?q=C%2B%2B',
    expect.objectContaining({ signal }),
  )
})
