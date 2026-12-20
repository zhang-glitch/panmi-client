import { useConfirm } from '@/components/useConfirm'
import { computed, inject, ref, watch, shallowReactive, type InjectionKey } from 'vue'
import { ApiError } from '@panmi/shared'
import {
  readConfig,
  saveConfig,
  type ConfigData,
  type Key,
  type Section,
  type Snapshot,
  type Sections,
} from '@/api/admin/config'
import { useSiteStore } from '@/stores/site'
import { useAction } from '../useAction'
import { keys, pick, payload } from './fields'
type Base = Snapshot<ConfigData>
export const draftKey: InjectionKey<ReturnType<typeof createDrafts>> = Symbol('管理配置')

// 生命周期绑定管理员身份。每个键只有一个已发布快照，兄弟页的草稿独立保留。
export function createDrafts() {
  const site = useSiteStore()
  const base = shallowReactive(new Map<Key, Base>())
  const edits = shallowReactive(new Map<Section, object>())
  const conflicts = shallowReactive(new Map<Section, Base>())
  const { run, busy, error } = useAction()
  function dirty(page: Section) {
    return (
      edits.has(page) &&
      JSON.stringify(edits.get(page)) !== JSON.stringify(pick(page, base.get(keys[page])!.data))
    )
  }
  const changed = computed(() => [...edits.keys()].some(dirty))
  function install(snapshot: Base, page?: Section) {
    const key = snapshot.data.key
    for (const other of edits.keys()) {
      if (keys[other] !== key) continue
      if (page === other || !dirty(other)) {
        edits.delete(other)
        conflicts.delete(other)
      } else if (
        JSON.stringify(pick(other, snapshot.data)) !== JSON.stringify(pick(other, base.get(key)!.data))
      )
        conflicts.set(other, snapshot)
    }
    base.set(key, snapshot)
  }
  function publish(snapshot: Base, page: Section) {
    install(snapshot, page)
    site.load()
  }
  return { base, edits, conflicts, dirty, changed, install, publish, busy, error, run }
}

export function useSection<S extends Section>(page: S) {
  const ask = useConfirm()
  const store = inject(draftKey)!
  const { base, edits, conflicts, install, publish, run, error, busy } = store
  const key = keys[page]
  const current = computed(() => base.get(key))
  const conflict = computed(() => conflicts.get(page))
  const dirty = computed(() => store.dirty(page))
  const otherDrafts = computed(() => [...edits.keys()].filter((key) => key !== page && store.dirty(key)))
  const revision = ref(0)
  function reset() {
    error.value = ''
    edits.delete(page)
    conflicts.delete(page)
    revision.value++
  }
  // 只在初次取得快照或撤销时初始化，读取草稿本身不修改共享状态。
  watch(
    [current, revision],
    ([snapshot]) => {
      if (snapshot && !edits.has(page)) edits.set(page, ref(pick(page, snapshot.data)).value as object)
    },
    { immediate: true },
  )
  const value = computed(() => edits.get(page) as Sections[S] | undefined)
  function refresh() {
    return run(async (signal) => install(await readConfig(key, signal)))
  }
  async function save() {
    const draft = value.value!
    if (
      'githubBoards' in draft &&
      !draft.githubBoards.some((row) => row.enabled) &&
      !(await ask('全部停用后门户将隐藏 GitHub 榜单，继续保存吗？', '全部停用'))
    )
      return
    return run(async (signal) => {
      try {
        publish(
          await saveConfig(key, current.value!.etag, payload(page, current.value!.data, draft), signal),
          page,
        )
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 409)) throw e
        // 另一管理员提交后只读取新基线，等待本页明确选择，禁止静默重试。
        const latest = await readConfig(key, signal)
        install(latest)
        conflicts.set(page, latest)
      }
    })
  }
  error.value = ''
  if (!current.value) refresh()
  return {
    value,
    current,
    revision,
    dirty,
    otherDrafts,
    busy,
    error,
    save,
    reset,
    refresh,
    conflict,
    keep: () => conflicts.delete(page),
    page,
  }
}
