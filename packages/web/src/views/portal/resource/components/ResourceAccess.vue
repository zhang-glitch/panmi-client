<script setup lang="ts">
import { ref } from 'vue'
import type { ResourceLink, ResourceSummary } from '@panmi/shared'
import ReportDialog from './ReportDialog.vue'

defineProps<{ resourceId: string; link: ResourceLink; status: ResourceSummary['reportStatus'] }>()
defineEmits<{ refresh: [] }>()
const copied = ref('')
async function copy(s: string) {
  try {
    await navigator.clipboard.writeText(s)
    copied.value = '已复制'
  } catch {
    copied.value = '请选中文字手动复制'
  }
}
</script>
<template>
  <div class="access">
    <p class="url">{{ link.url }}</p>
    <div class="resource-actions">
      <a
        class="primary"
        v-if="/^https?:\/\//i.test(link.url)"
        :href="link.url"
        target="_blank"
        rel="noreferrer"
      >
        打开网盘
      </a>
      <button class="quiet" @click="copy(link.url)">复制链接</button>
      <button class="quiet" v-if="link.extractionCode" @click="copy(link.extractionCode)">
        复制提取码 {{ link.extractionCode }}
      </button>
    </div>
    <p role="status">{{ copied }}</p>
    <ReportDialog @refresh="$emit('refresh')" :resource-id="resourceId" :status="status" />
  </div>
</template>
