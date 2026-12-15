// @vitest-environment jsdom
import { test, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { useGithubRanking } from '@/views/github/useGithubRanking'
import { useSiteStore } from '@/stores/site'
import { config } from '../../../fixtures/portal'
import { mountLogic, setupWeb } from '../../../setup'
import { mockHttp, pendingResponse } from '../../../mocks/http'

setupWeb()
test.each([200, 503])(
  '无配置不请求，切换后忽略旧榜单，错误、缓存和部分结果分别提示 (%i)',
  async (httpStatus) => {
    const { reply, request, fetchMock } = mockHttp()
    const site = useSiteStore()
    const { state } = mountLogic(useGithubRanking)
    expect(fetchMock).not.toHaveBeenCalled()
    const slow = pendingResponse()
    fetchMock.mockReturnValueOnce(slow.promise)
    site.config = config
    await flushPromises()
    reply({ message: '错误' }, 503)
    state.selected.value = 'new'
    await flushPromises()
    expect(request(0).signal?.aborted).toBe(true)
    expect(state.error.value).toBe('错误')
    reply({ items: [], stale: true })
    state.retry()
    await flushPromises()
    slow.reply({ items: [{ name: '旧榜单' }] }, httpStatus)
    await flushPromises()
    expect(state.error.value).toBe('')
    expect(state.repositories.value).toEqual([])
    expect(state.warning.value).toBe('正在展示缓存榜单')
    reply({ items: [], stale: true, partial: true })
    state.retry()
    await flushPromises()
    expect(state.warning.value).toBe('仅显示部分结果')
  },
)
