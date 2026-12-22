<script setup lang="ts">
import { useFieldValidation } from './useFieldValidation'
import { ref } from 'vue'
import { ElInput } from 'element-plus'

// v-model 及其 trim、number 修饰符直接交给 ElInput，避免重复处理中文输入法事件。
defineOptions({ inheritAttrs: false })
const props = defineProps<{ dismissOnEnter?: boolean; embedded?: boolean; validationHint?: string }>()
const field = ref<InstanceType<typeof ElInput>>()
const { problem, errorId } = useFieldValidation(field, props.validationHint)
function finishSearch(event: Event) {
  if (!(event instanceof KeyboardEvent)) return
  if (props.dismissOnEnter && event.key === 'Enter' && !event.isComposing && event.keyCode !== 229)
    field.value?.blur()
}
defineExpose({
  focus: () => field.value!.focus(),
  blur: () => field.value!.blur(),
})
</script>
<template>
  <ElInput
    ref="field"
    @keydown="finishSearch"
    v-bind="$attrs"
    class="app-input"
    :class="{ 'is-embedded': embedded }"
  />
  <span class="input-problem" :id="errorId" v-if="problem" role="alert">{{ problem }}</span>
</template>
