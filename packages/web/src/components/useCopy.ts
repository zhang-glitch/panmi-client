import { nextTick, onScopeDispose, ref } from 'vue'

// 局域网 HTTP 等非安全来源没有异步剪贴板接口，浏览器也可能拒绝授权。此时沿用点击手势内的旧接口。
function legacyCopy(text: string): boolean {
  const previous = document.activeElement as HTMLElement
  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  // 16px 避免 iPhone 聚焦时放大页面，其余属性保证输入框不参与布局也不可见。
  field.style.cssText =
    'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;font-size:16px;pointer-events:none'
  // 模态弹窗之外的节点不可聚焦，复制入口在弹窗内时，临时输入框放进最上层的弹窗。
  const dialogs = document.querySelectorAll('dialog[open]')
  ;([...dialogs].pop() ?? document.body).append(field)
  try {
    field.focus()
    field.select()
    field.setSelectionRange(0, text.length)
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    field.remove()
    previous.focus({ preventScroll: true })
  }
}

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
      // 迟到的成功响应不再显示已复制。
      if (current !== revision) return
    } catch {
      // 迟到的失败响应不再处理，也不把旧内容写进剪贴板。
      if (current !== revision) return
      if (!legacyCopy(text)) {
        // 剪贴板均不可用时全选原文。先让旧手动复制框卸载，再次复制同一内容也能重新全选。
        await nextTick()
        if (current === revision) manual.value = text
        return
      }
    }
    copied.value = key
    timer = setTimeout(reset, 1500)
  }
  return { copy, copied, manual, reset }
}
