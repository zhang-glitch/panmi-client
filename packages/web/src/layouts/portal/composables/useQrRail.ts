import { ref, onScopeDispose, nextTick } from 'vue'
// 前两项直接预览，其余共用“更多”。点击固定后，鼠标移过其他按钮不替换当前图片。
export function useQrRail() {
  const host = ref<HTMLElement>()
  const active = ref(-1)
  const selected = ref(-1)
  let pinned = false
  let timer: number
  function stop() {
    window.clearTimeout(timer)
  }
  function close() {
    stop()
    active.value = selected.value = -1
    pinned = false
  }
  function show(index: number) {
    active.value = index
    selected.value = index < 2 ? index : -1
  }
  function hover(index: number) {
    stop()
    if (!pinned) timer = window.setTimeout(() => show(index), 160)
  }
  function leave() {
    stop()
    if (!pinned) timer = window.setTimeout(close, 220)
  }
  function toggle(index: number) {
    stop()
    if (pinned && active.value === index) return close()
    pinned = true
    show(index)
  }
  function select(index: number) {
    stop()
    pinned = true
    const previous = selected.value
    selected.value = index
    // 列表与单图互斥，切换后把焦点交到返回按钮或之前选中的条目。
    nextTick(() => {
      const target =
        index < 0
          ? host.value?.querySelectorAll<HTMLButtonElement>('.qr-choice')[previous - 2]
          : host.value?.querySelector<HTMLButtonElement>('.qr-popup .link')
      target?.focus()
    })
  }
  function outside(e: Event) {
    if (!host.value!.contains(e.target as Node)) close()
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape' && active.value >= 0) {
      host.value!.querySelectorAll<HTMLButtonElement>('.qr-trigger')[active.value].focus()
      close()
    }
  }
  document.addEventListener('pointerdown', outside)
  document.addEventListener('focusin', outside)
  document.addEventListener('keydown', key)
  onScopeDispose(() => {
    stop()
    document.removeEventListener('pointerdown', outside)
    document.removeEventListener('focusin', outside)
    document.removeEventListener('keydown', key)
  })
  return { host, active, selected, stop, close, hover, leave, toggle, select }
}
