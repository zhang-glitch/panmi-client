import { computed } from 'vue'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'

export interface Question {
  title: string
  answer: string
  links?: { label: string; to: string }[]
  feedback?: string
}

// 两个入口使用相同的报价与奖励口径。站点配置尚未返回时，不能把未知费用当成零分。
export function useFeaturedQuestions() {
  const site = useSiteStore()
  const session = useSessionStore()
  return computed(() => {
    const points = site.config?.points
    const cost = session.isAdmin ? 0 : points?.detailUnlockCost
    const price =
      cost === 0
        ? '当前解锁不扣积分。'
        : cost
          ? '首次解锁每条资料需 ' + cost + ' 积分，具体以详情页为准。'
          : '解锁前请在详情页确认所需积分。'
    const rewards = ['可以在个人中心用兑换码领积分。']
    if (points?.signin) rewards.push('每日签到可得 ' + points.signin + ' 积分。')
    if (site.config?.tools.categories.length && !session.isAdmin && points?.toolApproved)
      rewards.push('工具首次被采纳可得 ' + points.toolApproved + ' 积分。')
    return {
      about: {
        title: '盘觅是什么？',
        answer:
          '盘觅是一款网盘资料搜索工具。输入关键词，就能从多个公开频道和搜索站点查找分享信息。你还可以在工具库发现、收藏和推荐实用工具。',
      },
      files: {
        title: '盘觅会存储或下载文件吗？',
        answer:
          '盘觅只展示分享信息，不保存网盘里的文件，也不会替你下载。打开分享链接后，预览、转存和下载都在对应的网盘完成。',
      },
      access: {
        title: '使用盘觅需要注册或付费吗？',
        answer:
          '搜索、筛选和查看摘要都不用注册或付费。获取分享链接需要登录并确认解锁。' +
          price +
          '赞助完全自愿。',
      },
      points: {
        title: '如何获取积分？重复查看会扣分吗？',
        answer:
          rewards.join('') + '同一账号再次查看已解锁的资料不重复扣分。原分享失效后，链接可能无法打开。',
        links: [{ label: '查看已解锁资源', to: '/account?tab=unlocked' }],
      },
      inactive: {
        title: '分享链接失效了怎么办？',
        answer:
          '分享可能已过期或被取消。解锁后，在资料详情页点「举报问题」，选择链接失效、提取码错误或内容不符。处理结果会发到站内消息。也可以回到搜索结果试试其他分享。',
      },
      rights: {
        title: '搜索资料要注意哪些版权问题？',
        answer:
          '能搜到分享链接，并不代表已获得作品授权。请优先选择作者或官方发布的资料，下载、转载或商用前先核对授权范围。解锁只让你查看分享信息，不授予作品使用权。',
      },
    } satisfies Record<string, Question>
  })
}
