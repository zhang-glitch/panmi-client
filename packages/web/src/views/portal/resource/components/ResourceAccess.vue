<script setup lang="ts">
import { computed, nextTick, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { useCopy } from '@/components/useCopy'
import AppIcon from '@/components/AppIcon.vue'
import {
  drivePasteHint,
  formatDriveShare,
  resolveShareLink,
  type ResourceLink,
  type ResourceSummary,
} from '@panmi/shared'
import ManualCopyField from './ManualCopyField.vue'
import SaveQrDialog from './SaveQrDialog.vue'
import ReportDialog from './ReportDialog.vue'

const props = defineProps<{
  resourceId: string
  drive: string
  driveType: string
  title: string
  link: ResourceLink
  status: ResourceSummary['reportStatus']
}>()
defineEmits<{ refresh: [] }>()
const { copy, copied, manual, reset } = useCopy()
const openLink = ref<HTMLAnchorElement>()
const narrow = window.matchMedia?.('(max-width: 720px)')
const mobile = ref(narrow?.matches ?? false)
// 三端使用相同的提取码。桌面端打开、复制和生成二维码仍使用原始地址。
const resolvedLink = computed(() =>
  resolveShareLink(props.driveType, props.link, { fillCode: mobile.value }),
)
const url = computed(() => resolvedLink.value.url)
const webLink = computed(() => /^https?:\/\//i.test(url.value))
const shareText = computed(() =>
  mobile.value ? formatDriveShare(props.driveType, props.title, resolvedLink.value) : url.value,
)
const combined = computed(() => shareText.value !== url.value)
const code = computed(() => resolvedLink.value.extractionCode)
const codeName = computed(() => (webLink.value ? '提取码' : '密码'))
const copyLabel = computed(() => {
  if (combined.value) return copied.value === 'url' ? '已复制' : '复制口令'
  return copied.value === 'url' ? '已复制链接' : '复制链接'
})
const guide = computed(() => {
  if (copied.value === 'code') return codeName.value + '已复制，请在需要时粘贴。'
  if (!webLink.value) return '复制后，在下载工具中新建任务并粘贴。'
  if (copied.value === 'plain') return '链接已复制，可粘贴到浏览器地址栏。'
  const next = drivePasteHint(props.driveType, props.drive)
  if (copied.value) return '已复制，请' + next
  return `打不开？点「${copyLabel.value}」，${next}`
})

const linkButton = ref<HTMLButtonElement>()
const plainButton = ref<HTMLButtonElement>()
const codeButton = ref<HTMLButtonElement>()
const manualLabel = computed(() => {
  if (manual.value === url.value) return '分享链接'
  if (manual.value !== shareText.value) return codeName.value
  return '分享内容'
})
function finishManual() {
  const button =
    manual.value === shareText.value ? linkButton : manual.value === url.value ? plainButton : codeButton
  reset()
  button.value!.focus()
}
// 切换分享内容时，旧复制结果和迟到的剪贴板响应不能再显示。
watch([url, shareText, code, mobile], reset)

const opening = shallowRef<{ x: number; y: number; time: number }>()
function startScan(event: MouseEvent) {
  reset()
  opening.value = { x: event.clientX, y: event.clientY, time: event.timeStamp }
}

// 缩窄时扫码入口会隐藏，焦点转移到仍可用的打开按钮。
function resize() {
  mobile.value = !!narrow?.matches
  if (mobile.value && opening.value) {
    opening.value = undefined
    nextTick(() => openLink.value?.focus())
  }
}
narrow?.addEventListener('change', resize)
onScopeDispose(() => narrow?.removeEventListener('change', resize))
</script>
<template>
  <div class="access shared-link">
    <div class="resource-actions">
      <a ref="openLink" class="primary" v-if="webLink" :href="url" target="_blank" rel="noreferrer">
        {{ mobile ? '打开' + drive : '打开网盘' }}
        <AppIcon v-if="!mobile" name="jump" :size="16" />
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
      <button
        ref="linkButton"
        type="button"
        :class="mobile && !webLink ? 'primary' : 'quiet'"
        @click="copy(shareText, 'url')"
      >
        <AppIcon :name="copied === 'url' ? 'check' : 'copy'" :size="16" />
        <span class="copy-label">{{ copyLabel }}</span>
      </button>
      <button
        ref="codeButton"
        type="button"
        class="quiet code-copy"
        v-if="code && (!mobile || !webLink)"
        @click="copy(code, 'code')"
      >
        <AppIcon :name="copied === 'code' ? 'check' : 'copy'" :size="16" />
        <span class="copy-label">{{ copied === 'code' ? '已复制' : '复制' + codeName }}</span>
      </button>
    </div>
    <p v-if="mobile && !manual" class="share-guide" role="status">{{ guide }}</p>
    <div v-if="combined" class="copy-options">
      <button ref="plainButton" type="button" class="plain-copy" @click="copy(url, 'plain')">
        <AppIcon v-if="copied === 'plain'" name="check" :size="13" />
        {{ copied === 'plain' ? '已复制' : '复制链接' }}
      </button>
      <button v-if="code" ref="codeButton" type="button" class="pin-copy" @click="copy(code, 'code')">
        <AppIcon v-if="copied === 'code'" name="check" :size="13" />
        {{ copied === 'code' ? '已复制' : '复制提取码' }}
      </button>
    </div>
    <ReportDialog @refresh="$emit('refresh')" :resource-id="resourceId" :status="status" />
    <ManualCopyField
      v-if="manual"
      :key="manual"
      :value="manual"
      :label="manualLabel"
      @done="finishManual"
    />
    <p v-else-if="!mobile" role="status" class="visually-hidden">{{ copied ? '已复制' : '' }}</p>
    <SaveQrDialog
      v-if="opening && webLink"
      :opening="opening"
      :key="url"
      :drive="drive"
      :title="title"
      :url="url"
      :code="code"
      @close="opening = undefined"
    />
  </div>
</template>
