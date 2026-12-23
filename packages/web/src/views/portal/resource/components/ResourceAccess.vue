<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { useCopy } from '@/components/useCopy'
import AppIcon from '@/components/AppIcon.vue'
import type { ResourceLink, ResourceSummary } from '@panmi/shared'
import ManualCopyField from './ManualCopyField.vue'
import SaveQrDialog from './SaveQrDialog.vue'
import ReportDialog from './ReportDialog.vue'

const props = defineProps<{
  resourceId: string
  drive: string
  title: string
  link: ResourceLink
  status: ResourceSummary['reportStatus']
}>()
defineEmits<{ refresh: [] }>()
const { copy, copied, manual, reset } = useCopy()
// 只清理首尾空白，保留分享地址原有的参数、转义和片段。
const url = computed(() => props.link.url.trim())
const webLink = computed(() => /^https?:\/\//i.test(url.value))
const openLink = ref<HTMLAnchorElement>()

const linkButton = ref<HTMLButtonElement>()
const codeButton = ref<HTMLButtonElement>()
function finishManual() {
  const button = manual.value === url.value ? linkButton : codeButton
  reset()
  button.value!.focus()
}
// 切换分享内容时，旧复制结果和迟到的剪贴板响应不能再显示。
watch([url, () => props.link.extractionCode], reset)

const opening = shallowRef<{ x: number; y: number; time: number }>()
function startScan(event: MouseEvent) {
  reset()
  opening.value = { x: event.clientX, y: event.clientY, time: event.timeStamp }
}

// 缩窄时扫码入口会隐藏，焦点转移到仍可用的打开按钮。
watch(opening, (open, _, cleanup) => {
  if (!open) return
  const narrow = window.matchMedia('(max-width: 720px)')
  function closeOnMobile() {
    opening.value = undefined
    nextTick(() => openLink.value?.focus())
  }
  narrow.addEventListener('change', closeOnMobile)
  cleanup(() => narrow.removeEventListener('change', closeOnMobile))
})
</script>
<template>
  <div class="access shared-link">
    <div class="resource-actions">
      <a ref="openLink" class="primary" v-if="webLink" :href="url" target="_blank" rel="noreferrer">
        打开网盘
        <AppIcon name="jump" :size="16" />
      </a>
      <button
        v-if="webLink"
        type="button"
        class="quiet scan-save"
        aria-haspopup="dialog"
        @click="startScan"
      >
        <AppIcon name="scan" :size="18" />
        扫码保存
      </button>
      <button ref="linkButton" type="button" class="quiet" @click="copy(url, 'url')">
        <AppIcon :name="copied === 'url' ? 'check' : 'copy'" :size="16" />
        <span class="copy-label">{{ copied === 'url' ? '已复制链接' : '复制链接' }}</span>
      </button>
      <button
        ref="codeButton"
        type="button"
        class="quiet code-copy"
        v-if="link.extractionCode"
        :aria-label="(copied === 'code' ? '已复制提取码 ' : '复制提取码 ') + link.extractionCode"
        @click="copy(link.extractionCode, 'code')"
      >
        <AppIcon :name="copied === 'code' ? 'check' : 'copy'" :size="16" />
        <span class="copy-label">
          <template v-if="copied === 'code'">已复制</template>
          <template v-else>
            <span class="copy-verb">复制</span>
            提取码
          </template>
        </span>
        <span class="access-code">{{ link.extractionCode }}</span>
      </button>
    </div>
    <ReportDialog @refresh="$emit('refresh')" :resource-id="resourceId" :status="status" />
    <ManualCopyField
      v-if="manual"
      :key="manual"
      :value="manual"
      :label="manual === url ? '分享链接' : '提取码'"
      @done="finishManual"
    />
    <p v-else role="status" class="visually-hidden">{{ copied ? '已复制' : '' }}</p>
    <SaveQrDialog
      v-if="opening && webLink"
      :opening="opening"
      :key="url"
      :drive="drive"
      :title="title"
      :url="url"
      :code="link.extractionCode"
      @close="opening = undefined"
    />
  </div>
</template>
