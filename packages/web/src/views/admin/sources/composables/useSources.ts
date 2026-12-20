import { useConfirm } from '@/components/useConfirm'
import { computed, ref, shallowRef, watch, inject, type Ref } from 'vue'
import {
  previewCatalog,
  syncCatalog,
  type Snapshot,
  type Catalog,
  type Source,
  type Category,
  type Sources,
} from '@/api/admin/config'
import { draftKey } from '@/modules/admin/config/useDrafts'
import { useAction } from '@/modules/admin/useAction'

export const groups = { channels: '频道', plugins: '插件', panTypes: '网盘类型' }
type Group = keyof Sources
type Row = Source | Category
export const idOf = (row: Row) => ('id' in row ? row.id : row.code)
export const nameOf = (row: Row) => ('name' in row ? row.name : row.label)
export function useSources(value: Ref<Sources | undefined>) {
  const ask = useConfirm()
  const store = inject(draftKey)!
  const catalog = shallowRef<Snapshot<Catalog>>()
  const dialog = ref(false),
    reason = ref(''),
    channel = store.channel
  const { busy, error, run } = useAction()
  const preview = computed(() => catalog.value?.data)
  const blocked = computed(() => store.dirty('sources') || store.dirty('search'))
  const checking = ref(false)
  async function check(open: boolean) {
    if (busy.value) return
    checking.value = open
    return run(async (signal) => {
      const result = await previewCatalog(signal)
      catalog.value = result
      dialog.value = open
    }).finally(() => (checking.value = false))
  }
  watch(
    () => store.base.get('search_config'),
    (base) => {
      if (base) check(false)
    },
    { immediate: true },
  )
  // 同步与回退直接更新目录。必须使用最近预览的令牌与版本，不借用表单的 ETag。
  async function sync(action: string) {
    if (
      !(await ask(
        action === 'sync' ? '确认同步上游目录？' : '确认回退最近一次同步？',
        action === 'sync' ? '同步目录' : '确认回退',
      ))
    )
      return
    return store.run(async (signal) => {
      const updated = await syncCatalog(catalog.value!, action, reason.value, signal)
      reason.value = ''
      dialog.value = false
      store.publish(updated, 'sources')
    })
  }
  function unavailable(row: Row, key: Group) {
    return !!preview.value?.unavailable.includes(key + ':' + idOf(row))
  }
  function count(key: Group) {
    return value.value![key].filter((row) => row.enabled && !unavailable(row, key)).length
  }
  const duplicate = computed(() =>
    [...value.value!.channels, ...value.value!.plugins].some(
      (row) => row.id.toLowerCase() === channel.value.toLowerCase(),
    ),
  )
  function add() {
    value.value!.channels.push({ id: channel.value, name: channel.value, enabled: false })
    channel.value = ''
  }
  async function remove(row: Row) {
    if (await ask('删除频道 ' + idOf(row) + '？保存后生效。', '删除频道'))
      value.value!.channels = value.value!.channels.filter((x) => x !== row)
  }
  function custom(row: Row) {
    return (
      preview.value!.customChannels.includes(idOf(row)) ||
      !store.base.get('search_config')!.data.channels!.some((x) => x.id === idOf(row))
    )
  }

  return {
    channel,
    duplicate,
    preview,
    checking,
    busy,
    error,
    dialog,
    reason,
    blocked,
    check,
    sync,
    count,
    unavailable,
    add,
    remove,
    custom,
  }
}

export function useSourceGroup(
  value: Ref<Sources>,
  group: Group,
  unavailable: ReturnType<typeof useSources>['unavailable'],
) {
  const ask = useConfirm()
  const query = ref(''),
    filter = ref('全部')
  const rows = computed(() =>
    value.value[group].filter((row) => {
      const match = (idOf(row) + ' ' + nameOf(row)).toLowerCase().includes(query.value.toLowerCase())
      if (filter.value === '不可用') return match && unavailable(row, group)
      if (filter.value === '已停用') return match && !row.enabled
      return match && (filter.value === '全部' || (row.enabled && !unavailable(row, group)))
    }),
  )
  const drives = computed(() => rows.value as Category[])
  const filtered = computed(() => !!query.value || filter.value !== '全部')
  // 先确定范围，再一次修改草稿，避免状态筛选在迭代中改变目标集合。
  function targetsFor(enabled: boolean) {
    return rows.value.filter((row) => row.enabled !== enabled && (!enabled || !unavailable(row, group)))
  }
  async function batch(enabled: boolean) {
    const targets = targetsFor(enabled)
    const action = enabled ? '启用' : '停用'
    if (
      targets.length &&
      (await ask(
        `将${action}全部匹配结果中的 ${targets.length} 个${groups[group]}，保存后生效。`,
        `${action} ${targets.length} 项`,
      ))
    ) {
      for (const row of targets) row.enabled = enabled
    }
  }

  return { query, filter, rows, drives, filtered, targetsFor, batch }
}
