import { requestId } from '@/utils/requestId'
import { computed, shallowRef, reactive, onScopeDispose } from 'vue'
import { uploadQr, qrUrl, type QrEntry } from '@/api/admin/site'
import { useAction } from '@/modules/admin/useAction'
import { previewFile } from '../qr'
export function useQrEditor(source: QrEntry, done: (row: QrEntry) => void) {
  const draft = reactive({ ...source })
  const pending = shallowRef<{ file: File; url: string; key: string }>()
  const checking = shallowRef(false)
  const { busy, error, run } = useAction()
  const dirty = computed(() => !!pending.value || JSON.stringify(draft) !== JSON.stringify(source))
  const src = computed(() => pending.value?.url || (draft.imageKey && qrUrl(draft.imageKey)))
  const valid = computed(() => !!(draft.name && src.value))
  function clear() {
    if (pending.value) URL.revokeObjectURL(pending.value.url)
    pending.value = undefined
    error.value = ''
  }
  onScopeDispose(clear)
  async function select(file: File) {
    await run(async (signal) => {
      checking.value = true
      try {
        const url = await previewFile(file)
        if (signal.aborted) URL.revokeObjectURL(url)
        else {
          clear()
          pending.value = { file, url, key: requestId() }
        }
      } catch (e) {
        error.value = (e as Error).message + (src.value ? '，已保留原图' : '')
      } finally {
        checking.value = false
      }
    })
  }
  function submit() {
    if (!valid.value) return
    return run(async (signal) => {
      const item = { ...draft }
      const selected = pending.value
      // 同一张图失败重试复用键，上传成功前不覆盖原条目，也不把本地地址写入配置。
      if (selected) item.imageKey = (await uploadQr(selected.file, selected.key, signal)).imageKey
      if (!signal.aborted) done(item)
    })
  }
  return { draft, pending, src, busy, checking, dirty, error, valid, clear, select, submit }
}
