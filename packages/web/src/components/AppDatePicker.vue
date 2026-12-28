<script setup lang="ts">
import { onMounted, ref, shallowRef, watch } from 'vue'
import { useFieldValidation } from './useFieldValidation'
import { ElConfigProvider, ElDatePicker } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
const props = defineProps<{
  ariaLabel: string
  required?: boolean
  disabled?: boolean
  disabledDate?: (date: Date) => boolean
}>()
const model = defineModel<string>({ required: true })
const field = ref<HTMLElement>()
const host = shallowRef<HTMLElement>()
const control = shallowRef<{ input: HTMLInputElement }>()
onMounted(() => {
  host.value = field.value!.closest('dialog') ?? document.body
  // ElDatePicker 不透传 required 给内部输入框，直接接入与 AppInput 相同的表单校验。
  const input = field.value!.querySelector('input')!
  input.required = props.required
  control.value = { input }
})
const { problem, errorId, clear } = useFieldValidation(control, (input) =>
  input.validity.valueMissing ? '请选择日期' : input.validationMessage,
)
// 从日历选中日期不会触发原生 input 事件，显示值同步后再清除过期提示。
watch(
  model,
  () => {
    control.value!.input.setCustomValidity('')
    clear()
  },
  { flush: 'post' },
)
defineExpose({
  reportError(message: string) {
    const { input } = control.value!
    input.setCustomValidity(message)
    input.reportValidity()
  },
})
</script>
<template>
  <span class="app-date" ref="field">
    <ElConfigProvider :locale="zhCn">
      <ElDatePicker
        type="date"
        :model-value="model"
        @update:model-value="model = $event ?? ''"
        :aria-label="ariaLabel"
        :disabled="disabled"
        :disabled-date="disabledDate"
        format="YYYY-MM-DD"
        value-format="YYYY-MM-DD"
        placeholder="请选择日期"
        :append-to="host"
        placement="top-start"
        :fallback-placements="['top-end', 'bottom-start']"
        :popper-options="{
          strategy: 'fixed',
          modifiers: [
            { name: 'preventOverflow', options: { padding: 8, altAxis: true, tether: false } },
          ],
        }"
        popper-class="app-picker app-calendar"
      />
    </ElConfigProvider>
  </span>
  <span class="input-problem" :id="errorId" v-if="problem" role="alert">{{ problem }}</span>
</template>
