// @vitest-environment jsdom
import { ref, nextTick } from 'vue'
import { test, expect, vi } from 'vitest'
import { templates } from '@/modules/github/ranking'
import { useTemplate } from '@/views/portal/github/composables/useTemplate'
import { useSessionStore } from '@/stores/session'
import { user } from '../../../../fixtures/portal'
import { setupWeb, mountLogic } from '../../../../setup'
setupWeb()
test('十套个人模板与管理默认值、账号和榜单隔离，存储失败保留页内选择', async () => {
  const id = ref('x'),
    fallback = ref('paper')
  const use = () => useTemplate(id, fallback)
  const { state } = mountLogic(use)
  for (const name of Object.keys(templates)) {
    state.choose(name)
    expect(state.selected.value).toBe(name)
  }
  expect(mountLogic(use).state.selected.value).toBe('office')
  id.value = 'y'
  await nextTick()
  expect(state.selected.value).toBe('paper')
  fallback.value = 'code'
  expect(state.selected.value).toBe('code')
  id.value = 'x'
  await nextTick()
  expect(state.selected.value).toBe('office')
  const session = useSessionStore()
  session.user = user
  await nextTick()
  expect(state.selected.value).toBe('code')
  state.choose('host')
  state.choose('code')
  expect(state.personal.value).toBe('')
  fallback.value = 'invalid'
  expect(state.selected.value).toBe('paper')
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error()
  })
  state.choose('forest')
  expect(state.temporary.value).toBe(true)
  session.user = undefined
  await nextTick()
  session.user = user
  await nextTick()
  expect(state.selected.value).toBe('forest')
})
