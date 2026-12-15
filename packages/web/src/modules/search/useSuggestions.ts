import { ref, watch, type Ref } from 'vue'
import { getSuggestions } from '@/api/search'

// 失焦或关键词变化都会取消上一轮防抖和查询，避免旧结果重新展开。
export function useSuggestions(inputText: Ref<string>) {
  const focus = ref(false)
  const composing = ref(false)
  const dismissed = ref(false)
  const items = ref<string[]>([])
  const selectedIndex = ref(-1)

  watch([inputText, focus, composing], ([v, active, typing], _, cleanup) => {
    dismissed.value = false
    items.value = []
    selectedIndex.value = -1
    if (!active || typing || !v.trim()) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const r = await getSuggestions(v.trim(), controller.signal)
        if (!controller.signal.aborted && !dismissed.value) items.value = r.items
      } catch {
        // 联想不可用时仍允许提交原关键词。
      }
    }, 220)
    cleanup(() => {
      controller.abort()
      clearTimeout(timer)
    })
  })

  function key(e: KeyboardEvent) {
    // 输入法选词优先，避免方向键同时改变联想结果。
    if (e.isComposing) return
    if (e.key === 'Escape') {
      dismissed.value = true
      items.value = []
      selectedIndex.value = -1
    }
    if (items.value.length && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault()
      const count = items.value.length
      if (e.key === 'ArrowDown') selectedIndex.value = (selectedIndex.value + 1) % count
      else selectedIndex.value = selectedIndex.value <= 0 ? count - 1 : selectedIndex.value - 1
    }
  }

  return { composing, focus, items, selectedIndex, key }
}
