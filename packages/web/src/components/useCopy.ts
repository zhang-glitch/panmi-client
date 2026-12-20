import { onScopeDispose, ref } from 'vue'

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
      if (current === revision) manual.value = text
    }
  }
  return { copy, copied, manual, reset }
}
