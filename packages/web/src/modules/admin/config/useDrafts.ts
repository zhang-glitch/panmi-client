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
  // 尚未点“添加”的输入只在本次管理员工作区存活，不能混入提交载荷。
  const channel = ref('')
  const categoryCode = ref('')
  const categoryName = ref('')
  function pending(page: Section) {
    if (page === 'sources' && channel.value) return '频道尚未添加'
    if (page === 'tools' && (categoryCode.value || categoryName.value)) return '分类尚未添加'
    return ''
  }
  function clearPending(page: Section) {
    if (page === 'sources') channel.value = ''
    if (page === 'tools') categoryCode.value = categoryName.value = ''
  }
  function dirty(page: Section) {
    return !!pending(page) || modified(page)
  }
  function modified(page: Section) {
    return (
      edits.has(page) &&
      JSON.stringify(edits.get(page)) !== JSON.stringify(pick(page, base.get(keys[page])!.data))
    )
  }
  // 保存同一配置下的其他栏目会刷新 edits，尚未添加的输入仍需参与离开提醒。
  const drafts = computed(() => (Object.keys(keys) as Section[]).filter(dirty))
  const changed = computed(() => drafts.value.length > 0)
  function install(snapshot: Base, page?: Section) {
    const key = snapshot.data.key
    for (const other of edits.keys()) {
      if (keys[other] !== key) continue
      if (page === other || !modified(other)) {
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
  return {
    channel,
    categoryCode,
    categoryName,
    pending,
    clearPending,
    base,
    edits,
    conflicts,
    dirty,
    drafts,
    changed,
    install,
    publish,
    busy,
    error,
    run,
  }
}

export function useSection<S extends Section>(page: S) {
  const ask = useConfirm()
  const store = inject(draftKey)!
  const { base, edits, conflicts, install, publish, run, error, busy } = store
  const key = keys[page]
  const current = computed(() => base.get(key))
  const conflict = computed(() => conflicts.get(page))
  const pending = computed(() => store.pending(page))
  const dirty = computed(() => store.dirty(page))
  const otherDrafts = computed(() => store.drafts.value.filter((key) => key !== page))
  const revision = ref(0)
  function reset() {
    error.value = ''
    store.clearPending(page)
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
  const original = computed(() => current.value && pick(page, current.value.data))
  function changed(select: (data: Sections[S]) => unknown) {
    return !!(
      value.value &&
      original.value &&
      JSON.stringify(select(value.value)) !== JSON.stringify(select(original.value))
    )
  }
  function refresh() {
    return run(async (signal) => install(await readConfig(key, signal)))
  }
  async function save() {
    if (pending.value) return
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
    changed,
    categoryCode: store.categoryCode,
    categoryName: store.categoryName,
    pending,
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
