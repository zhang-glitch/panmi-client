import { useConfirm } from '@/components/useConfirm'
import { computed, inject, ref, watch, reactive, shallowReactive, type InjectionKey } from 'vue'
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
import { equal, reconcile, type Choices, type Difference } from './merge'
type Base = Snapshot<ConfigData>
export const draftKey: InjectionKey<ReturnType<typeof createDrafts>> = Symbol('管理配置')

// 生命周期绑定管理员身份。每个键只有一个已发布快照，兄弟页的草稿独立保留。
export function createDrafts() {
  const site = useSiteStore()
  const base = shallowReactive(new Map<Key, Base>())
  const edits = shallowReactive(new Map<Section, object>())
  const conflicts = shallowReactive(
    new Map<Section, { before: ConfigData; rows: Difference[]; choices: Choices }>(),
  )
  const mergedPages = shallowReactive(new Set<Section>())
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
    const draft = edits.get(page)
    if (!draft) return false
    const original = base.get(keys[page])!.data
    if (page === 'limits') {
      const { overrides, dynamicKeyFailuresPerIp } = draft as Sections['limits']
      const saved = original.overrides!
      const ids = Object.keys(overrides)
      return (
        dynamicKeyFailuresPerIp !== original.dynamicKeyFailuresPerIp ||
        ids.length !== Object.keys(saved).length ||
        ids.some(
          (id) => overrides[id].guest !== saved[id]?.guest || overrides[id].user !== saved[id]?.user,
        )
      )
    }
    return !equal(draft, pick(page, original))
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
        mergedPages.delete(other)
      } else if (
        other === 'limits' ||
        !equal(pick(other, snapshot.data), pick(other, base.get(key)!.data))
      ) {
        const before = conflicts.get(other)?.before ?? base.get(key)!.data
        const { merged, rows } = reconcile(other, before, edits.get(other)!, snapshot.data)
        if (rows.length) conflicts.set(other, { before, rows, choices: reactive({}) })
        else {
          conflicts.delete(other)
          edits.set(other, ref(merged).value)
          mergedPages.add(other)
        }
      }
    }
    base.set(key, snapshot)
  }
  // 合并提示只属于当前这份未保存草稿。包括采纳全部最新值、手动改回原值以及跨栏刷新。
  watch(drafts, (pages) => {
    for (const page of mergedPages) if (!pages.includes(page)) mergedPages.delete(page)
  })
  function publish(snapshot: Base, page: Section) {
    install(snapshot, page)
    if (page !== 'limits') site.load()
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
    mergedPages,
    dirty,
    modified,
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
  const merged = computed(() => store.mergedPages.has(page))
  const pending = computed(() => store.pending(page))
  const dirty = computed(() => store.dirty(page))
  const otherDrafts = computed(() => store.drafts.value.filter((key) => key !== page))
  const revision = ref(0)
  const onlyEntry = computed(() => page === 'tools' && pending.value && !store.modified(page))
  // 仅在本栏目保留一次撤销前的快照。切页、重新编辑或版本变化后不覆盖新内容。
  const restore = ref<() => void>()
  watch([dirty, current], ([modified, base], [, previous]) => {
    if (modified || base !== previous) restore.value = undefined
  })
  function reset() {
    const previous = edits.get(page)!
    const previousConflict = conflict.value
    const wasMerged = merged.value
    const channel = store.channel.value
    const code = store.categoryCode.value
    const name = store.categoryName.value
    restore.value = () => {
      edits.set(page, previous)
      if (previousConflict) conflicts.set(page, previousConflict)
      if (wasMerged) store.mergedPages.add(page)
      if (page === 'sources') store.channel.value = channel
      if (page === 'tools') {
        store.categoryCode.value = code
        store.categoryName.value = name
      }
      revision.value++
      restore.value = undefined
    }
    error.value = ''
    store.clearPending(page)
    edits.delete(page)
    conflicts.delete(page)
    store.mergedPages.delete(page)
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
    return !!(value.value && original.value && !equal(select(value.value), select(original.value)))
  }
  function refresh() {
    return run(async (signal) => install(await readConfig(key, signal)))
  }
  function resolveConflict(choices: Choices) {
    const { before } = conflict.value!
    const result = reconcile(page, before, value.value!, current.value!.data, choices)
    edits.set(page, ref(result.merged).value)
    conflicts.delete(page)
    store.mergedPages.add(page)
    revision.value++
  }
  async function save() {
    if (pending.value) return
    const draft = value.value!
    if ('overrides' in draft && draft.overrides.global) {
      const { guest, user } = draft.overrides.global
      const saved = current.value!.data.overrides?.global
      const low = []
      if (guest < 10 && guest !== saved?.guest) low.push(`游客每个 IP ${guest} 次`)
      if (user < 10 && user !== saved?.user) low.push(`普通用户每个账号 ${user} 次`)
      if (
        low.length &&
        !(await ask(`每分钟仅允许${low.join('、')}，可能影响页面加载和登录。仍要保存吗？`, '仍要保存'))
      )
        return
    }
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
        // 刷新版本并合并草稿，仍须用户确认后才会再次写入。
        const latest = await readConfig(key, signal)
        install(latest)
        // 同一版本也可能只更新了兄弟栏目。提示当前页仍需确认，不让保存按钮看起来毫无响应。
        store.mergedPages.add(page)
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
    restore,
    onlyEntry,
    refresh,
    conflict,
    merged,
    resolveConflict,
    page,
  }
}
