import { feedbackHref } from '@/modules/site/feedback'
import { defineStore } from 'pinia'
import { ref, shallowRef, computed } from 'vue'
import type { Config } from '@panmi/shared'
import { getPublicConfig } from '@/api/site'
import { useThemeStore } from './theme'

export const useSiteStore = defineStore('site', () => {
  const config = shallowRef<Config>()
  const failed = ref(false)
  const theme = useThemeStore()
  const drives = computed(() => config.value?.panTypes.filter((t) => t.enabled) ?? [])
  const driveLabel = (code: string) => drives.value.find((t) => t.code === code)?.label || code
  const feedback = computed(() => feedbackHref(config.value?.site.feedbackTarget?.trim() || ''))
  // 导航、首页与页脚共用发布条件，未启用的榜单不展示入口。
  const hasBoards = computed(() =>
    config.value?.tools.githubBoards?.some(
      (b) => b.source !== 'trending' || config.value?.tools.githubRankingVersion === 2,
    ),
  )
  // 公开配置已经过滤停用项。独立排序，不修改请求返回的快照。
  const codes = computed(
    () => config.value?.site.qrCodes.slice().sort((a, b) => a.order - b.order) ?? [],
  )
  let revision = 0
  async function load() {
    const attempt = ++revision
    failed.value = false
    try {
      const data = await getPublicConfig()
      if (attempt !== revision) return
      config.value = data
      theme.applyDefault(data.site.defaultTheme)
    } catch {
      if (attempt === revision) failed.value = true
    }
  }
  return { config, failed, load, codes, feedback, drives, driveLabel, hasBoards }
})
