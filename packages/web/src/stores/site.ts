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
  // 反馈仅允许站点配置的 HTTPS 地址或邮箱，避免将其他协议传给链接。
  const feedback = computed(() => {
    const value = config.value?.site.feedbackTarget.trim() || ''
    if (value.startsWith('https://') && URL.canParse(value)) {
      const url = new URL(value)
      return url.username || url.password ? '' : value
    }
    if (/^[^@\s:?#]+@[^@\s:?#]+\.[^@\s:?#]+$/.test(value)) return 'mailto:' + value
    return ''
  })
  async function load() {
    failed.value = false
    try {
      const data = await getPublicConfig()
      config.value = data
      theme.applyDefault(data.site.defaultTheme)
    } catch {
      failed.value = true
    }
  }
  return { config, failed, load, feedback, drives, driveLabel }
})
