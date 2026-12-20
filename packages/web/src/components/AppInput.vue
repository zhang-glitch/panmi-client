<script setup lang="ts">
import { ref } from 'vue'
import { ElInput } from 'element-plus'

// v-model 及其 trim、number 修饰符直接交给 ElInput，避免重复处理中文输入法事件。
defineProps<{ embedded?: boolean }>()
const field = ref<InstanceType<typeof ElInput>>()
defineExpose({
  focus: () => field.value!.focus(),
  blur: () => field.value!.blur(),
})
</script>
<template>
  <ElInput ref="field" class="app-input" :class="{ 'is-embedded': embedded }" />
</template>
