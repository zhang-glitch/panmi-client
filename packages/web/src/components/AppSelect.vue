<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { ElOption, ElSelect } from 'element-plus'

type Value = string | number | boolean
type Option = { value: Value; label: string }
const props = defineProps<{
  options: Record<string, string> | Option[]
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
}>()
const model = defineModel<Value>()
const emit = defineEmits<{ change: [value: Value] }>()
const items = computed(() =>
  Array.isArray(props.options)
    ? props.options
    : Object.entries(props.options).map(([value, label]) => ({ value, label })),
)
// “全部”与“移除”使用空字符串作为有效选项，必填分类则需要显示占位提示。
const emptyValues = computed(() =>
  items.value.some((item) => item.value === '') ? [null, undefined] : ['', null, undefined],
)
const field = ref<InstanceType<typeof ElSelect>>()
const host = shallowRef<HTMLElement>()
// 浏览器模态框在顶层，挂到 body 的浮层会被挡住且无法交互。
onMounted(() => {
  host.value = field.value!.$el.closest('dialog') ?? document.body
})
</script>
<template>
  <ElSelect
    ref="field"
    class="app-select"
    v-model="model"
    :aria-label="ariaLabel"
    :placeholder="placeholder ?? '请选择'"
    :disabled="disabled"
    :empty-values="emptyValues"
    :append-to="host"
    popper-class="app-picker"
    no-data-text="暂无选项"
    @change="emit('change', $event)"
  >
    <template v-if="$slots.prefix" #prefix><slot name="prefix" /></template>
    <ElOption
      v-for="item in items"
      :key="String(item.value)"
      :label="item.label"
      :value="item.value"
      :data-value="String(item.value)"
    />
  </ElSelect>
</template>
