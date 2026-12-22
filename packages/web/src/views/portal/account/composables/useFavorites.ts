import { ApiError } from '@panmi/shared'
import { useSessionStore } from '@/stores/session'
import { ref, shallowRef } from 'vue'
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
  // 写入成功后再改变卡片，撤销时还原原来的排序位置。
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
