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
  return { config, failed, load, drives, driveLabel }
})
