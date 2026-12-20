<script setup lang="ts">
import { ElButton, ElUpload, type UploadFile } from 'element-plus'
import { ref } from 'vue'
defineProps<{ accept: string; disabled?: boolean }>()
const emit = defineEmits<{ select: [file: File] }>()
const picker = ref<InstanceType<typeof ElUpload>>()
// 组件只负责选文件，预览、校验以及何时上传由业务表单决定。
function picked(file: UploadFile) {
  picker.value!.clearFiles()
  emit('select', file.raw!)
}
</script>
<template>
  <ElUpload
    ref="picker"
    class="app-file-picker"
    :disabled
    :accept
    :auto-upload="false"
    :show-file-list="false"
    :on-change="picked"
  >
    <ElButton :disabled native-type="button"><slot /></ElButton>
  </ElUpload>
</template>
