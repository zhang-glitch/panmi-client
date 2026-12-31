<script setup lang="ts">
import { closeSiteDialog } from '@/modules/site/closeSiteDialog'
import { ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import type { HomeNotice } from '@/api/messages'
import { formatDateTime } from '@/utils/format'

defineProps<{ notice: HomeNotice }>()
const emit = defineEmits<{ dismiss: [] }>()
const dialog = ref<HTMLDialogElement>()
// Esc 返回公告入口，明确点「知道了」才一并收起横幅。
let acknowledge = false
function close(dismiss: boolean) {
  if (!dialog.value?.open || dialog.value.classList.contains('closing')) return
  acknowledge = dismiss
  void closeSiteDialog(dialog.value)
}
</script>
<template>
  <aside class="notice-bar" aria-label="最新公告" aria-live="polite">
    <button class="preview" aria-haspopup="dialog" @click="dialog?.showModal()">
      <AppIcon name="announce" :size="17" />
      <b>公告</b>
      <span :title="notice.title">{{ notice.title }}</span>
      <AppIcon name="down" :size="14" />
    </button>
    <button class="plain" aria-label="关闭公告" @click="emit('dismiss')">
      <AppIcon name="close" :size="15" />
    </button>
  </aside>
  <dialog
    ref="dialog"
    class="site-dialog"
    aria-labelledby="notice-title"
    @cancel.prevent="close(false)"
    @close="acknowledge && emit('dismiss')"
  >
    <div class="dialoghead">
      <span>
        <AppIcon name="announce" :size="17" />
        系统公告
      </span>
      <button class="plain" aria-label="关闭公告详情" @click="close(false)">
        <AppIcon name="close" :size="17" />
      </button>
    </div>
    <h2 id="notice-title">{{ notice.title }}</h2>
    <time :datetime="notice.publishedAt">{{ formatDateTime(notice.publishedAt) }}</time>
    <p>{{ notice.body }}</p>
    <button class="primary" @click="close(true)">知道了</button>
  </dialog>
</template>
<style scoped>
.notice-bar {
  position: absolute;
  top: 94px;
  z-index: 2;
  display: flex;
  align-items: center;
  max-width: min(580px, 90%);
  padding: 3px 4px 3px 14px;
  border-radius: 24px;
  background: color-mix(in srgb, var(--surface) 79%, transparent);
  box-shadow: var(--soft);
  font-size: 14px;
}
.preview,
.dialoghead span {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--accent);
}
.preview {
  min-width: 0;
  min-height: 34px;
}
.preview b {
  font-size: 13px;
}
.preview span {
  overflow: hidden;
  text-overflow: ellipsis;
  border-left: 1px solid var(--line);
  padding-left: 10px;
  margin-left: 3px;
  color: var(--ink);
}
.preview svg:last-child {
  transform: rotate(-90deg);
}
.plain {
  height: 34px;
  width: 34px;
  margin-left: 4px;
  color: var(--muted);
}
dialog {
  width: min(490px, 92%);
  overflow-wrap: anywhere;
}
.dialoghead {
  margin: -5px -5px 12px 0;
  font-size: 14px;
}
time {
  display: block;
  font-size: 12px;
  margin-top: 7px;
  color: var(--muted);
}
p {
  white-space: pre-wrap;
  line-height: 1.85;
  margin: 18px 0 24px;
  padding-top: 16px;
  border-top: var(--edge);
}
.primary {
  display: flex;
  margin-left: auto;
}
@media (max-width: 720px) {
  .notice-bar {
    top: 70px;
    font-size: 13px;
  }
}
</style>
