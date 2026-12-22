import { useConfirm } from '@/components/useConfirm'
import { computed, ref, shallowRef } from 'vue'
import { ApiError } from '@panmi/shared'
import { content, saveContent, type Revision } from '@/api/admin/github'
import { useRecords } from '@/modules/records/useRecords'
import { useAction } from '@/modules/admin/useAction'

// 仓库更名时优先匹配稳定 ID。旧记录缺 ID 时使用规范化全名。
function same(a: Revision, b: Revision) {
  return a.repoId && b.repoId
    ? a.repoId === b.repoId
    : a.fullName.toLowerCase() === b.fullName.toLowerCase()
}
export function useContent(board: string) {
  const ask = useConfirm()
  const query = ref(''),
    filter = ref('全部')
  let applied = ''
  const list = useRecords((cursor, signal) => content(board, applied, cursor, signal))
  const rows = computed(() =>
    list.rows.value.filter(
      (x) => filter.value === '全部' || (filter.value === '已屏蔽' ? x.hidden : x.usage),
    ),
  )
  const draft = ref<Revision>(),
    latest = shallowRef<Revision>()
  const { run, error, busy } = useAction()
  const dirty = computed(() => !!draft.value)
  function search() {
    applied = query.value
    list.refilter()
  }
  function edit(row: Revision) {
    error.value = ''
    latest.value = undefined
    draft.value = { ...row }
  }
  function resolve(keep: boolean) {
    if (keep) draft.value!.revision = latest.value!.revision
    else draft.value = { ...latest.value! }
    latest.value = undefined
  }
  function save() {
    const value = draft.value!
    return run(async (signal) => {
      try {
        await saveContent(board, { ...value, usage: value.usage?.trim() || null })
        draft.value = undefined
        // 编辑会改变服务端游标顺序，重新加载避免重复或漏行。
        list.refilter()
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 409)) throw e
        let cursor = ''
        do {
          const result = await content(board, value.fullName, cursor, signal)
          const match = result.items.find((x) => same(value, x))
          if (match) {
            latest.value = match
            return
          }
          cursor = result.nextCursor || ''
        } while (cursor)
        throw e
      }
    })
  }
  async function toggle(row: Revision) {
    if (
      await ask(
        row.hidden ? '恢复展示该仓库？' : '确认屏蔽该仓库？',
        row.hidden ? '恢复展示' : '屏蔽仓库',
      )
    ) {
      edit(row)
      draft.value!.hidden = !row.hidden
      save()
    }
  }
  return {
    query,
    filter,
    search,
    list,
    rows,
    edit,
    save,
    draft,
    latest,
    dirty,
    error,
    busy,
    resolve,
    toggle,
  }
}
