<script setup lang="ts">
import { ref } from 'vue'
import { useFieldValidation } from './useFieldValidation'
import { ElInput } from 'element-plus'
defineOptions({ inheritAttrs: false })
const field = ref<InstanceType<typeof ElInput>>()
const { problem, errorId } = useFieldValidation(field)
withDefaults(defineProps<{ rows?: number }>(), { rows: 3 })
</script>
<template>
  <ElInput
    ref="field"
    v-bind="$attrs"
    type="textarea"
    word-limit-position="outside"
    class="app-textarea"
    :rows="rows"
    resize="vertical"
  />
  <span class="input-problem" :id="errorId" v-if="problem" role="alert">{{ problem }}</span>
</template>
