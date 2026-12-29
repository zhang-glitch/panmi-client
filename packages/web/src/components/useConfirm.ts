import { nextTick, onScopeDispose } from 'vue'
import { ElMessageBox } from 'element-plus'

// 同一时间只展示一个确认框。页面销毁时结束等待，避免旧页面的确认触发写入。
let pending = false

export function useConfirm() {
  let active = true
  let cancel: (() => void) | undefined
  onScopeDispose(() => {
    active = false
    if (cancel) {
      cancel()
      ElMessageBox.close()
    }
  })

  return async function ask(message: string, action = '确认', cancelText = '取消') {
    if (!active || pending) return false
    pending = true
    const disposed = new Promise<false>((resolve) => {
      cancel = () => resolve(false)
    })
    const modal = document.querySelector<HTMLDialogElement>('dialog[open]')
    // Element Plus 处理 Esc 后，不要让同一次按键再触发外层 dialog 的 cancel。
    function protectDialog(event: KeyboardEvent) {
      if (event.key === 'Escape') event.preventDefault()
    }
    modal?.addEventListener('keydown', protectDialog, true)
    try {
      const destructive = /放弃|删除|停用|封禁|退出|屏蔽|撤销|下线/.test(action)
      const decision = ElMessageBox.confirm(message, destructive ? action : '请确认操作', {
        appendTo: modal ?? document.body,
        lockScroll: false,
        customClass: destructive ? 'app-confirm destructive' : 'app-confirm',
        autofocus: !destructive,
        confirmButtonText: action,
        cancelButtonText: cancelText,
        closeOnClickModal: false,
        showClose: false,
        type: 'warning',
      })
      if (destructive) {
        // 等 Element Plus 设置好焦点范围，再让回车默认保留输入。
        void nextTick(() => {
          const cancelButton = document.querySelector<HTMLButtonElement>(
            '.app-confirm.destructive .el-message-box__btns button',
          )
          if (cancelButton)
            requestAnimationFrame(() => {
              if (
                cancelButton.isConnected &&
                cancelButton.closest('.app-confirm') === document.activeElement
              )
                cancelButton.focus()
            })
        })
      }
      return await Promise.race([decision.then(() => active), disposed])
    } catch (reason) {
      if (reason === 'cancel' || reason === 'close') return false
      throw reason
    } finally {
      modal?.removeEventListener('keydown', protectDialog, true)
      cancel = undefined
      pending = false
    }
  }
}
