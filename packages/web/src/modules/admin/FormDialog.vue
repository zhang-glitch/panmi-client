<script setup lang="ts">
import { openEditor } from '@/components/formViewport'
import AppIcon from '@/components/AppIcon.vue'
import { useConfirm } from '@/components/useConfirm'
import { routerKey } from 'vue-router'
import { inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { useFormError } from './useFormError'
const props = defineProps<{ title: string; dirty?: boolean; busy?: boolean; error?: string }>()
const emit = defineEmits<{ close: [] }>()
const modal = ref<HTMLDialogElement>()
const ask = useConfirm()
useFormError(() => props.error, modal)
function unload(event: BeforeUnloadEvent) {
  if (props.dirty || props.busy) event.preventDefault()
}
async function canLeave() {
  return (
    !props.busy &&
    (!props.dirty || (await ask('当前窗口中填写的内容不会保存。', '放弃修改', '继续编辑')))
  )
}
// 路由提交前只确认，导航被其他守卫取消时保留原窗口。
const removeGuard = inject(routerKey, null)?.beforeEach(canLeave)
onMounted(() => {
  openEditor(modal.value!)
  window.addEventListener('beforeunload', unload)
})
onBeforeUnmount(() => {
  removeGuard?.()
  window.removeEventListener('beforeunload', unload)
  modal.value!.close()
})
async function close() {
  if (await canLeave()) emit('close')
}
</script>
<template>
  <dialog ref="modal" class="admin-dialog" :aria-label="title" @cancel.prevent="close">
    <div class="admin-row">
      <h2>{{ title }}</h2>
      <button type="button" class="plain" aria-label="关闭" :disabled="busy" @click="close">
        <AppIcon name="close" :size="20" />
      </button>
    </div>
    <slot :close="close" />
  </dialog>
</template>
