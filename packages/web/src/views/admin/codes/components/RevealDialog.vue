<script setup lang="ts">
import { ref } from 'vue'
import { revealCode, type Code } from '@/api/admin/codes'
import { useAction } from '@/modules/admin/useAction'
import FormDialog from '@/modules/admin/FormDialog.vue'
import CodeValue from './CodeValue.vue'
import CodeSummary from './CodeSummary.vue'
const props = defineProps<{ row: Code }>()
const emit = defineEmits<{ close: [] }>()
const { run, busy, error } = useAction()
const code = ref('')
// 关闭后卸载弹窗并取消读取，列表和持久化缓存都不保留完整码。
function load() {
  run(async (signal) => {
    code.value = (await revealCode(props.row.id, signal)).code
  })
}
load()
</script>
<template>
  <FormDialog title="查看码值" @close="emit('close')">
    <CodeSummary :row />
    <p v-if="busy" role="status">正在读取码值…</p>
    <p v-else-if="error" role="alert" class="retry-note">
      {{ error }}
      <button class="quiet" @click="load">重试</button>
    </p>
    <CodeValue v-else :code />
  </FormDialog>
</template>
