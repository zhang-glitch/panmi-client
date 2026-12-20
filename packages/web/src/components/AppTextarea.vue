<script setup lang="ts">
import { ElInput } from 'element-plus'
withDefaults(defineProps<{ rows?: number }>(), { rows: 3 })
</script>
<template>
  <ElInput type="textarea" class="app-textarea" :rows="rows" resize="vertical" />
</template>
