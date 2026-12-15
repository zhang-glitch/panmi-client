import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Theme } from '@panmi/shared'
import { read, write } from '@/utils/storage'

declare global {
  interface Window {
    setTheme(mode: Theme): void
  }
}

export const useThemeStore = defineStore('theme', () => {
  // index.html 在样式加载前完成首次应用，并负责监听系统主题。
  const mode = ref(document.documentElement.dataset.mode as Theme)
  function select(value: Theme) {
    mode.value = value
    window.setTheme(value)
    write('panmi-theme', value)
  }
  // 服务端默认主题只用于没有主动选择过的浏览器。
  function applyDefault(value: Theme) {
    if (read('panmi-theme')) return
    mode.value = value
    window.setTheme(value)
    write('panmi-default', value)
  }
  return { mode, select, applyDefault }
})
