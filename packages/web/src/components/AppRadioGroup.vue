<script setup lang="ts">
import { ElRadio, ElRadioGroup } from 'element-plus'
defineProps<{ options: Record<string, string> }>()
const model = defineModel<string>({ required: true })
</script>
<template>
  <ElRadioGroup class="app-radio-group" v-model="model">
    <ElRadio v-for="(label, value) in options" :key="value" :value="value" border>
      {{ label }}
    </ElRadio>
  </ElRadioGroup>
</template>
