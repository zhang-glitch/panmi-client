import { computed } from 'vue'
import { useSiteStore } from '@/stores/site'
import { useFeaturedQuestions, type Question } from '@/modules/site/useFeaturedQuestions'

export interface QuestionGroup {
  name: string
  icon: string
  items: Question[]
}

export function useQuestions() {
  const site = useSiteStore()
  const featured = useFeaturedQuestions()
  return computed<QuestionGroup[]>(() => {
    const { about, files, access, points, inactive, rights } = featured.value
    const canSubmit = site.config?.tools.categories.length
    const tools: Question[] = [
      {
        title: '怎么找到并收藏常用工具？',
        answer:
          '在工具库搜索名称、简介或标签，按分类筛选，也可以点卡片上的标签找同类工具。点「详情」能复制链接或访问网站。登录后点爱心，就能在工具库的「我的收藏」里找到它。工具暂时隐藏时，收藏也会暂时隐藏，恢复展示后会重新出现。',
        links: [
          { label: '去工具库', to: '/tools' },
          { label: '查看我的收藏', to: '/account?tab=favorites' },
        ],
      },
      {
        title: '如何向盘觅提交工具？',
        answer: canSubmit
          ? '先在工具库搜一下名称，避免重复推荐。登录后点「提交工具」，填写名称和网址、选择分类，再用一句话说明用途和使用条件。普通用户提交后需要等待审核，管理员和超级管理员可直接发布。'
          : '工具库暂未开放投稿。已经提交的工具仍可在个人中心查看审核进度。',
        links: canSubmit ? [{ label: '去工具库', to: '/tools' }] : undefined,
      },
      {
        title: '在哪里查看投稿结果？被拒绝后怎么办？',
        answer:
          '打开工具库的「我的投稿」，查看审核状态和原因。普通用户修改后提交重审，审核期间保留旧版本。管理员编辑已发布版后直接生效。审核结果也会发到站内消息。',
        links: [{ label: '查看投稿进度', to: '/account?tab=submissions' }],
      },
    ]
    if (site.hasBoards)
      tools.push({
        title: 'GitHub 榜单有什么用？',
        answer:
          '这里可以发现开源项目。选择榜单后，点项目名称前往 GitHub 查看代码和使用说明。想分享榜单时，可以切换海报模板、保存图片或复制文案。',
        links: [{ label: '浏览 GitHub 榜单', to: '/github' }],
      })
    return [
      {
        name: '关于盘觅',
        icon: 'info',
        items: [
          about,
          files,
          access,
          {
            title: '来源和网盘有什么区别？',
            answer:
              '来源是盘觅找到分享信息的地方，比如一个公开频道。网盘是存放文件的平台。同一个频道可以分享多个网盘的链接，筛选网盘时请按你方便使用的平台选择。',
          },
        ],
      },
      {
        name: '搜索与使用',
        icon: 'search',
        items: [
          {
            title: '搜不到想要的资料怎么办？',
            answer:
              '先清空网盘和时间筛选，再缩短关键词。比如把「零基础摄影入门完整版教程」改成「摄影入门」。也可以试试别名、简称或英文原名。',
            links: [{ label: '回首页试搜', to: '/' }],
          },
          {
            title: '结果太多，怎样缩小范围？',
            answer:
              '用主题加用途或格式，例如「项目周报 PPT」。再选常用网盘和时间范围。想找最近发布的资料选「最新」，想优先看标题与关键词更匹配的资料选「相关度」。',
          },
          {
            title: '为什么搜索结果的数量会变化？',
            answer:
              '多个来源返回结果的时间不同。部分来源还没响应时，盘觅会先展示已经找到的内容。搜索过程中会自动更新各网盘的数量。你也可以随时点「查看全部」，查看该网盘当前已找到的结果。',
          },
          {
            title: '怎么打开链接和复制提取码？',
            answer:
              '在资料详情页确认解锁后，可打开分享或复制链接。如果原分享附有提取码，也可以单独复制。网盘要求登录或验证时，请在对应平台完成。',
          },
          inactive,
        ],
      },
      {
        name: '账号与积分',
        icon: 'points',
        items: [
          {
            title: '怎么登录？手机上不方便扫码怎么办？',
            answer:
              '点页面上的「登录」。使用微信登录时，可以扫码并在小程序确认。若登录窗口显示「动态密钥」，在盘觅小程序的「我的」里打开「动态密钥」，将 6 位数字输入网页。密钥只可用一次，请勿转发。',
          },
          points,
          {
            title: '每天什么时候可以再次签到？',
            answer:
              '签到按北京时间计算，每天一次，零点后可以重新签到。登录后打开个人中心，按钮显示「今日已签到」就说明今天已经完成。',
            links: [{ label: '前往个人中心', to: '/account' }],
          },
          {
            title: '在哪里输入兑换码？为什么提示无法领取？',
            answer:
              '登录后在个人中心点「输入兑换码」。请核对码值和有效期，已用尽或达到个人领取次数上限的兑换码无法继续领取。领取成功后可在积分流水中查看到账记录。',
            links: [{ label: '查看积分流水', to: '/account?tab=transactions' }],
          },
          {
            title: '解锁后找不到资料，还能再打开吗？',
            answer:
              '确认登录的是原账号，在个人中心的「已解锁资源」里按标题搜索。标为「已不可用」的资料目前无法重新获取链接。原分享被取消后，盘觅也无法恢复原文件。',
            links: [{ label: '查找解锁记录', to: '/account?tab=unlocked' }],
          },
        ],
      },
      { name: '工具与榜单', icon: 'tools', items: tools },
      {
        name: '安全与支持',
        icon: 'shield',
        items: [
          rights,
          {
            title: '盘觅会显示我的搜索历史吗？',
            answer:
              '盘觅没有个人搜索历史列表。首页热词用于展示热门关键词。登录后的解锁记录和工具收藏可在个人中心查看。使用公用设备时，请在个人中心的「设置」里退出登录。',
          },
          {
            title: '发现工具信息错误或有版权问题，怎么反馈？',
            answer: site.feedback
              ? '工具网址失效时，可在工具详情里反馈。涉及版权或其他问题时，请通过下方入口提供页面地址、相关标题和问题说明，方便核对。请勿发送密码或登录密钥。'
              : '站点暂未配置对外联系地址。已解锁资料的链接或内容有问题时，可以在详情页点「举报问题」，选择对应原因。',
            feedback: site.feedback,
          },
          {
            title: '赞助盘觅会增加积分吗？',
            answer:
              '赞助出于自愿，不增加积分，也不会解锁资料。可在页脚点「自愿赞助」，选择微信支付或支付宝，付款前请核对收款人。反馈失效链接、推荐好工具也是对盘觅的支持。',
          },
        ],
      },
    ]
  })
}
