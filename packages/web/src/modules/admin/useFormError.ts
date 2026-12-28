import { watch, type Ref } from 'vue'
import { ElMessage } from 'element-plus'

// 仅用于无法归到具体字段的操作错误。原生对话框位于浏览器顶层，消息要挂到当前弹窗内。
export function useFormError(error: () => string | undefined, host: Ref<HTMLElement | undefined>) {
  watch(
    error,
    (message, _, cleanup) => {
      if (!message) return
      const root = host.value!
      const toast = ElMessage.error({
        message,
        appendTo: root.querySelector<HTMLDialogElement>('dialog[open]') ?? root,
        customClass: 'admin-error-message',
        duration: 4000,
        showClose: true,
      })
      cleanup(() => toast.close())
    },
    { flush: 'post' },
  )
}
