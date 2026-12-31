import { onScopeDispose, ref } from 'vue'

// 与小屏布局保持同一断点，旋转屏幕时不重置当前路由或表单。
export function usePhone() {
  const media = window.matchMedia?.('(max-width: 720px)')
  const phone = ref(media?.matches ?? false)
  function sync() {
    phone.value = !!media?.matches
  }
  media?.addEventListener?.('change', sync)
  onScopeDispose(() => media?.removeEventListener?.('change', sync))
  return phone
}
