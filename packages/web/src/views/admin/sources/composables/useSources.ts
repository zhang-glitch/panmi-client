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
  const store = inject(draftKey)!
  const group = ref<Group>('channels'),
    query = ref(''),
    filter = ref('全部')
  const catalog = shallowRef<Snapshot<Catalog>>()
  const dialog = ref(false),
    reason = ref(''),
    channel = ref('')
  const { busy, error, run } = useAction()
  const preview = computed(() => catalog.value?.data)
  const blocked = computed(() => store.dirty('sources') || store.dirty('search'))
  function check(open: boolean) {
    return run(async (signal) => {
      const result = await previewCatalog(signal)
      catalog.value = result
      dialog.value = open
    })
  }
  watch(
    () => store.base.get('search_config'),
    (base) => {
      if (base) check(false)
    },
    { immediate: true },
  )
  // 同步与回退直接更新目录。必须使用最近预览的令牌与版本，不借用表单的 ETag。
  function sync(action: string) {
    if (!confirm(action === 'sync' ? '确认同步上游目录？' : '确认回退最近一次同步？')) return
    return store.run(async (signal) => {
      const updated = await syncCatalog(catalog.value!, action, reason.value, signal)
      reason.value = ''
      dialog.value = false
      store.publish(updated, 'sources')
    })
  }
  function unavailable(row: Row, key: Group = group.value) {
    return !!preview.value?.unavailable.includes(key + ':' + idOf(row))
  }
  function count(key: Group) {
    return value.value![key].filter((row) => row.enabled && !unavailable(row, key)).length
  }
  const rows = computed(() =>
    value.value![group.value].filter((row) => {
      const match = (idOf(row) + ' ' + nameOf(row)).toLowerCase().includes(query.value.toLowerCase())
      if (filter.value === '不可用') return match && unavailable(row)
      if (filter.value === '已停用') return match && !row.enabled
      return match && (filter.value === '全部' || (row.enabled && !unavailable(row)))
    }),
  )
  const drives = computed(() => rows.value as Category[])
  const filtered = computed(() => !!query.value || filter.value !== '全部')
  watch(group, () => {
    query.value = ''
    filter.value = '全部'
  })
  const duplicate = computed(() =>
    [...value.value!.channels, ...value.value!.plugins].some(
      (row) => row.id.toLowerCase() === channel.value.toLowerCase(),
    ),
  )
  function add() {
    value.value!.channels.push({ id: channel.value, name: channel.value, enabled: false })
    channel.value = ''
    query.value = ''
    filter.value = '全部'
  }
  function remove(row: Row) {
    if (confirm('删除频道 ' + idOf(row) + '？'))
      value.value!.channels = value.value!.channels.filter((x) => x !== row)
  }
  function custom(row: Row) {
    return (
      preview.value!.customChannels.includes(idOf(row)) ||
      !store.base.get('search_config')!.data.channels!.some((x) => x.id === idOf(row))
    )
  }
  // 先确定范围，再一次修改草稿，避免状态筛选在迭代中改变目标集合。
  function batch(enabled: boolean) {
    const targets = rows.value.filter(
      (row) => row.enabled !== enabled && (!enabled || !unavailable(row)),
    )
    if (targets.length && confirm('确认批量' + (enabled ? '启用' : '停用') + targets.length + '项？'))
      for (const row of targets) row.enabled = enabled
  }
  return {
    group,
    query,
    filter,
    channel,
    duplicate,
    preview,
    busy,
    error,
    dialog,
    reason,
    blocked,
    rows,
    drives,
    filtered,
    check,
    sync,
    count,
    unavailable,
    add,
    remove,
    custom,
    batch,
  }
}
