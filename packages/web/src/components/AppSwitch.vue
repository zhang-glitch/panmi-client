<script setup lang="ts">
import { ElSwitch } from 'element-plus'
const enabled = defineModel<boolean>({ required: true })
</script>
<template>
  <ElSwitch class="app-switch" v-model="enabled" />
</template>
