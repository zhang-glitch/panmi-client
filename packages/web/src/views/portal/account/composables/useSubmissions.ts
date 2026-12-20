import { useConfirm } from '@/components/useConfirm'
import { ref } from 'vue'
import { deleteSubmission, getSubmissions, type Submission } from '@/api/tools'
import { errorMessage } from '@/api/http'
import { useRecords } from '@/modules/records/useRecords'

export function useSubmissions() {
  const ask = useConfirm()
  const records = useRecords(getSubmissions)
  const { rows, reset } = records
  const editing = ref<Submission>()
  const deleting = ref(false)
  const failure = ref('')
  async function remove(entry: Submission) {
    if (!(await ask('确认删除这条投稿？', '删除投稿'))) return
    deleting.value = true
    failure.value = ''
    try {
      await deleteSubmission(entry)
      rows.value = rows.value.filter((item) => item.id !== entry.id)
    } catch (e) {
      failure.value = errorMessage(e)
    } finally {
      deleting.value = false
    }
  }
  // 重审可能改变列表次序和候选内容，重新取首屏以同步服务端状态。
  function saved() {
    editing.value = undefined
    reset()
  }

  return { ...records, editing, deleting, failure, remove, saved }
}
