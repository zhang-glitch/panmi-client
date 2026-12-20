import { useConfirm } from '@/components/useConfirm'
import { computed, ref, shallowRef } from 'vue'
import { users, adjust, changeRole, changeStatus, type Member } from '@/api/admin/users'
import { useRecords } from '@/modules/records/useRecords'
import { useAction } from '@/modules/admin/useAction'
export function useMembers() {
  const ask = useConfirm()
  const keyword = ref(''),
    reason = ref(''),
    delta = ref(0),
    notice = ref('')
  let query = ''
  const list = useRecords((cursor, signal) => users(cursor, signal, query))
  const member = shallowRef<Member>()
  type Action = '调整积分' | '封禁' | '解封' | '授予管理员' | '撤销管理员'
  const action = ref<Action>('调整积分')
  const changingRole = computed(() => ['授予管理员', '撤销管理员'].includes(action.value))
  const { busy, error, idempotency, run } = useAction()
  const balance = computed(() => member.value!.balance + Number(delta.value))
  function search() {
    query = keyword.value
    list.refilter()
  }
  function open(row: Member, name: Action) {
    member.value = row
    action.value = name
    reason.value = ''
    delta.value = 0
    notice.value = error.value = ''
  }
  async function submit() {
    const target = member.value!,
      why = reason.value
    if (!(await ask('确认' + action.value + ' · ' + target.nickname + '？', action.value))) return
    return run(async () => {
      if (action.value === '调整积分') {
        const change = delta.value
        const receipt = await adjust(target.id, change, why, idempotency({ id: target.id, change, why }))
        notice.value = '调整成功，交易后余额 ' + receipt.balance
      } else if (changingRole.value) {
        await changeRole(target.id, action.value === '授予管理员' ? 'admin' : 'user', why)
        notice.value = action.value + '成功，目标用户需重新登录'
      } else {
        await changeStatus(target.id, target.status === 'active' ? 'banned' : 'active', why)
        notice.value = action.value + '成功'
      }
      member.value = undefined
      // 交易回执可能来自幂等重放，当前余额须重新查询。
      list.refilter()
    })
  }
  return {
    keyword,
    reason,
    delta,
    notice,
    list,
    member,
    action,
    changingRole,
    busy,
    error,
    balance,
    search,
    open,
    submit,
  }
}
