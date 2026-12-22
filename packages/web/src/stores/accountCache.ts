import type { Page } from '@panmi/shared'
import type { Balance, Transaction } from '@/api/points'
import type { Unlocked } from '@/api/resource'
import type { Submission, Tool } from '@/api/tools'

// 每个栏目只保留最后一组成功结果和游标，不保存链接、兑换码、弹窗或草稿。
function recent<T>() {
  let value: T | undefined
  let key = ''
  let until = 0
  let revision = 0
  return {
    read(query = '') {
      if (key === query && Date.now() < until) return value
    },
    writer(query = '') {
      const version = ++revision
      return (result: T) => {
        if (version !== revision) return
        key = query
        value = result
        until = Date.now() + 60_000
      }
    },
    clear() {
      revision++
      value = undefined
      key = ''
    },
  }
}

export type RecentPage<T> = ReturnType<typeof recent<Page<T>>>

export function createAccountCache() {
  const sections = {
    balance: recent<Balance>(),
    transactions: recent<Page<Transaction>>(),
    unlocked: recent<Page<Unlocked>>(),
    favorites: recent<Page<Tool>>(),
    submissions: recent<Page<Submission>>(),
  }
  return {
    ...sections,
    clear() {
      Object.values(sections).forEach((section) => section.clear())
    },
    // 写入期间可能离开页面或收到旧读请求。开始和结束都让相关快照失效。
    async change<T>(keys: (keyof typeof sections)[], operation: Promise<T>) {
      keys.forEach((key) => sections[key].clear())
      try {
        return await operation
      } finally {
        keys.forEach((key) => sections[key].clear())
      }
    },
  }
}
