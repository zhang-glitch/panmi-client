import { ref } from 'vue'
import { getFavorites, setFavorite } from '@/api/tools'
import { errorMessage } from '@/api/http'
import { useRecords } from '@/modules/records/useRecords'
export function useFavorites() {
  const records = useRecords(getFavorites)
  const { rows } = records
  const removing = ref('')
  const failure = ref('')
  // 服务端确认后再移除，失败时列表顺序和滚动位置均保留。
  async function remove(id: string) {
    removing.value = id
    failure.value = ''
    try {
      await setFavorite(id, false)
      rows.value = rows.value.filter((item) => item.id !== id)
    } catch (e) {
      failure.value = errorMessage(e)
    } finally {
      removing.value = ''
    }
  }
  return { ...records, removing, failure, remove }
}
