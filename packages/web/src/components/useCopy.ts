import { nextTick, onScopeDispose, ref } from 'vue'

export function useCopy() {
  const copied = ref('')
  const manual = ref('')
  let timer: ReturnType<typeof setTimeout> | undefined
  let revision = 0
  function reset() {
    revision++
    clearTimeout(timer)
    copied.value = manual.value = ''
  }
  onScopeDispose(reset)
  async function copy(text: string, key = text) {
    reset()
    const current = revision
    try {
      await navigator.clipboard.writeText(text)
      if (current !== revision) return
      copied.value = key
      timer = setTimeout(reset, 1500)
    } catch {
      // 剪贴板接口缺失时会同步抛错。先让旧手动复制框卸载，再次复制同一内容也能重新全选。
      await nextTick()
      if (current === revision) manual.value = text
    }
  }
  return { copy, copied, manual, reset }
}
