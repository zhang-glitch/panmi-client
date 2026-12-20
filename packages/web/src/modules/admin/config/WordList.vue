<script setup lang="ts">
import AppTextarea from '@/components/AppTextarea.vue'
import { useId } from 'vue'
import { words } from './fields'
defineProps<{ label: string; problem?: string; rows?: number }>()
const id = useId()
const model = defineModel<string[]>({ required: true })
// 输入时保留分隔符，离开输入框后再去空、去重。
</script>
<template>
  <label>
    {{ label }}
    <AppTextarea
      :rows="rows ?? 3"
      :aria-invalid="problem ? 'true' : undefined"
      :aria-describedby="problem ? id : undefined"
      :model-value="model.join('，')"
      placeholder="用逗号或换行分隔"
      @input="model = $event.split('，')"
      @change="model = words($event)"
    />
    <span v-if="problem" :id class="input-problem">{{ problem }}</span>
  </label>
</template>
