import { ApiError } from '@panmi/shared'
import { useSessionStore } from '@/stores/session'
import { ref, shallowRef, watch } from 'vue'
import { getFavorites, setFavorite, type Tool } from '@/api/tools'
import { errorMessage } from '@/api/http'
import { useRecords } from '@/modules/records/useRecords'
export function useFavorites() {
  const session = useSessionStore()
  const records = useRecords(getFavorites, session.accountCache.favorites)
  const { rows } = records
  const removing = ref('')
  const failure = ref('')
  const last = shallowRef<{ tool: Tool; index: number }>()
  const restoring = ref(false)
  // 切换栏目时，另一页的收藏写入可能晚于本页首查。仅补查缺少的数据或仍在途的旧查询。
  watch(
    () => session.favoriteChange,
    (change) => {
      if (
        !change ||
        removing.value === change.id ||
        (restoring.value && last.value?.tool.id === change.id)
      )
        return
      if (
        records.loading.value ||
        (change.favorite && !rows.value.some((row) => row.id === change.id))
      ) {
        void records.refilter()
      } else if (!change.favorite) {
        rows.value = rows.value.filter((row) => row.id !== change.id)
      }
    },
    { flush: 'sync' },
  )
  // 爱心立即切换，写入成功后再移除卡片，撤销时还原原来的排序位置。
  async function remove(id: string) {
    if (removing.value || restoring.value) return
    const index = rows.value.findIndex((row) => row.id === id)
    if (index < 0) return
    const tool = rows.value[index]
    const user = session.user?.id
    removing.value = id
    failure.value = ''
    try {
      await session.accountCache.change(['favorites'], setFavorite(id, false))
      if (user !== session.user?.id) return
      session.favoriteChange = { id, favorite: false }
      rows.value = rows.value.filter((row) => row.id !== id)
      last.value = { tool, index }
    } catch (e) {
      if (user !== session.user?.id) return
      if (e instanceof ApiError && e.status === 401) session.requireLogin()
      else failure.value = errorMessage(e)
    } finally {
      removing.value = ''
    }
  }
  async function undo() {
    const record = last.value
    if (!record || removing.value || restoring.value) return
    const { tool, index } = record
    const user = session.user?.id
    restoring.value = true
    failure.value = ''
    try {
      await session.accountCache.change(['favorites'], setFavorite(tool.id, true))
      if (user !== session.user?.id) return
      session.favoriteChange = { id: tool.id, favorite: true }
      const items = rows.value.filter((row) => row.id !== tool.id)
      items.splice(index, 0, tool)
      rows.value = items
      last.value = undefined
    } catch (e) {
      if (user !== session.user?.id) return
      if (e instanceof ApiError && e.status === 401) session.requireLogin()
      else failure.value = errorMessage(e)
    } finally {
      restoring.value = false
    }
  }
  return { ...records, removing, failure, remove, last, restoring, undo }
}
