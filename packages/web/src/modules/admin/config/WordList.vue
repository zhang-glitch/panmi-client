<script setup lang="ts">
import { words } from './fields'
defineProps<{ label: string }>()
const model = defineModel<string[]>({ required: true })
// 输入时保留分隔符，离开输入框后再去空、去重。
</script>
<template>
  <label>
    {{ label }}
    <textarea
      rows="3"
      :value="model.join('，')"
      placeholder="用逗号或换行分隔"
      @input="model = ($event.target as HTMLTextAreaElement).value.split('，')"
      @change="model = words(($event.target as HTMLTextAreaElement).value)"
    />
  </label>
</template>
