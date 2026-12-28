import { onScopeDispose } from 'vue'

// 桌面打开编辑器即可输入。触屏设备保留浏览器初始焦点，避免自动唤起键盘。
export function openEditor(dialog: HTMLDialogElement) {
  dialog.showModal()
  if (window.matchMedia?.('(pointer: fine) and (min-width: 769px)').matches) {
    dialog
      .querySelector<HTMLElement>(
        'input:not([readonly],:disabled,[type=hidden],[type=file],[type=checkbox],[type=radio]),textarea:not(:disabled,[readonly])',
      )
      ?.focus()
  }
}

// 软键盘有时只压缩视觉视口。用同一套可见高度约束底部面板和居中弹窗。
export function useFormViewport() {
  if (!window.visualViewport) return
  const viewport = window.visualViewport
  const style = document.documentElement.style
  function sync() {
    // 软键盘弹出后，浏览器还可能向上平移页面，居中弹窗要同时扣除上下不可见区域。
    style.setProperty('--form-top', viewport.offsetTop + 'px')
    style.setProperty('--form-height', viewport.height + 'px')
    style.setProperty(
      '--form-bottom',
      Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + 'px',
    )
    document
      .querySelector<HTMLElement>('dialog[open] :is(input,textarea):focus')
      ?.scrollIntoView({ block: 'nearest' })
  }
  sync()
  viewport.addEventListener('resize', sync)
  viewport.addEventListener('scroll', sync)
  onScopeDispose(() => {
    viewport.removeEventListener('resize', sync)
    viewport.removeEventListener('scroll', sync)
    style.removeProperty('--form-top')
    style.removeProperty('--form-height')
    style.removeProperty('--form-bottom')
  })
}
