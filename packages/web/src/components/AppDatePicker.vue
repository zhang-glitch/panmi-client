<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import { ElConfigProvider, ElDatePicker } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
defineProps<{ ariaLabel: string; disabled?: boolean; disabledDate?: (date: Date) => boolean }>()
const model = defineModel<string>({ required: true })
const field = ref<HTMLElement>()
const host = shallowRef<HTMLElement>()
onMounted(() => {
  host.value = field.value!.closest('dialog') ?? document.body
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
        popper-class="app-picker"
      />
    </ElConfigProvider>
  </span>
</template>
