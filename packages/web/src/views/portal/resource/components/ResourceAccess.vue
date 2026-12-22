<script setup lang="ts">
import { useCopy } from '@/components/useCopy'
import AppIcon from '@/components/AppIcon.vue'
import type { ResourceLink, ResourceSummary } from '@panmi/shared'
import ReportDialog from './ReportDialog.vue'

defineProps<{ resourceId: string; link: ResourceLink; status: ResourceSummary['reportStatus'] }>()
defineEmits<{ refresh: [] }>()
const { copy, copied, manual } = useCopy()
</script>
<template>
  <div class="access shared-link">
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
        <AppIcon name="jump" :size="16" />
      </a>
      <button class="quiet" @click="copy(link.url, 'url')">
        <AppIcon :name="copied === 'url' ? 'check' : 'copy'" :size="16" />
        {{ copied === 'url' ? '已复制链接' : '复制链接' }}
      </button>
      <button class="quiet" v-if="link.extractionCode" @click="copy(link.extractionCode, 'code')">
        <AppIcon :name="copied === 'code' ? 'check' : 'copy'" :size="16" />
        {{ copied === 'code' ? '已复制' : '复制提取码' }}
        <span class="access-code">{{ link.extractionCode }}</span>
      </button>
    </div>
    <p role="status" :class="{ 'visually-hidden': !manual }">
      {{ manual ? '请选中文字手动复制' : copied ? '已复制' : '' }}
    </p>
    <span class="manual-code" v-if="manual && manual === link.extractionCode">{{ manual }}</span>
    <ReportDialog @refresh="$emit('refresh')" :resource-id="resourceId" :status="status" />
  </div>
</template>
