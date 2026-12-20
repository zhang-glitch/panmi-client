<script setup lang="ts">
import AppTextarea from '@/components/AppTextarea.vue'
import { words } from './fields'
defineProps<{ label: string }>()
const model = defineModel<string[]>({ required: true })
// 输入时保留分隔符，离开输入框后再去空、去重。
</script>
<template>
  <label>
    {{ label }}
    <AppTextarea
      :rows="3"
      :model-value="model.join('，')"
      placeholder="用逗号或换行分隔"
      @input="model = $event.split('，')"
      @change="model = words($event)"
    />
  </label>
</template>
