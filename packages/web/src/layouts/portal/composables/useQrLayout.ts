import { computed, ref, onScopeDispose } from 'vue'
import type { useSiteStore } from '@/stores/site'
// 断点切换时直接卸载旧面板，清理焦点、图片与悬停任务。
export function useQrLayout(site: ReturnType<typeof useSiteStore>) {
  const wide = ref(window.innerWidth >= 768)
  function resize() {
    wide.value = window.innerWidth >= 768
  }
  window.addEventListener('resize', resize)
  onScopeDispose(() => window.removeEventListener('resize', resize))
  const desktop = computed(() => wide.value && site.codes.length > 0)
  const mobile = computed(() => !wide.value && site.codes.length > 0)
  return { desktop, mobile }
}
