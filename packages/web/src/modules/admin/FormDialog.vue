<script setup lang="ts">
import { useConfirm } from '@/components/useConfirm'
import BrandLoading from '@/components/BrandLoading.vue'
import { onBeforeUnmount, onMounted, ref } from 'vue'
const props = defineProps<{ title: string; dirty?: boolean; busy?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const modal = ref<HTMLDialogElement>()
onMounted(() => modal.value!.showModal())
// 先关闭再移除，原生 dialog 才能把焦点交还给触发按钮。
onBeforeUnmount(() => modal.value!.close())
// 遮罩与焦点交给原生模态窗口。Esc 和关闭按钮共用同一份离开确认。
async function close() {
  if (!props.busy && (!props.dirty || (await ask('放弃未保存的输入？', '放弃修改', '继续编辑'))))
    emit('close')
}
const ask = useConfirm()
</script>
<template>
  <dialog ref="modal" class="admin-dialog" :aria-label="title" @cancel.prevent="close">
    <div class="admin-row">
      <h2>
        {{ title }}
        <BrandLoading v-if="busy" compact>处理中…</BrandLoading>
      </h2>
      <button type="button" :disabled="busy" aria-label="关闭" @click="close">关闭</button>
    </div>
    <slot :close="close" />
  </dialog>
</template>
