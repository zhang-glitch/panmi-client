<script setup lang="ts">
import { ElPopover } from 'element-plus'
import { onScopeDispose, ref, useId, useTemplateRef, watchPostEffect } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps<{ anchor: HTMLButtonElement; name: string; title: string }>()
const titleId = useId()
const emit = defineEmits<{ close: []; dismiss: [] }>()
const sheet = useTemplateRef('sheet')
const mobile = ref(window.innerWidth <= 720)
// 以页面内容为边界，避开浏览器为滚动条保留的空隙。
const bounds = { boundary: document.body, padding: 12 }
const popperOptions = {
  modifiers: [
    { name: 'flip', options: bounds },
    { name: 'preventOverflow', options: { ...bounds, altAxis: true } },
  ],
}

// 按需挂载，长列表只为当前打开的记录监听窗口变化。
function resize() {
  mobile.value = window.innerWidth <= 720
}
window.addEventListener('resize', resize)
onScopeDispose(() => window.removeEventListener('resize', resize))

function dismissOutside(event: PointerEvent) {
  // 点击其他行时保留新目标的焦点，让这次点击直接生效。
  const target = event.target as Element
  if (!props.anchor.contains(target) && !target.closest('.reason-panel')) emit('dismiss')
}
function escape(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}
watchPostEffect((cleanup) => {
  const dialog = sheet.value
  if (dialog) {
    dialog.showModal()
    cleanup(() => dialog.close())
  } else {
    document.addEventListener('pointerdown', dismissOutside, true)
    document.addEventListener('keydown', escape)
    cleanup(() => {
      document.removeEventListener('pointerdown', dismissOutside, true)
      document.removeEventListener('keydown', escape)
    })
  }
})
</script>

<template>
  <Teleport v-if="mobile" to="body">
    <dialog
      ref="sheet"
      class="reason-panel"
      :aria-labelledby="titleId"
      @cancel.prevent="emit('close')"
      @click.self="emit('close')"
    >
      <div class="reason-content">
        <div class="dialoghead">
          <h2 :id="titleId">{{ name }}</h2>
          <button type="button" class="plain" aria-label="关闭" autofocus @click="emit('close')">
            <AppIcon name="close" :size="20" />
          </button>
        </div>
        <slot :mobile="true" />
      </div>
    </dialog>
  </Teleport>
  <ElPopover
    v-else
    visible
    virtual-triggering
    :virtual-ref="anchor"
    trigger="click"
    role="dialog"
    :title="title"
    placement="bottom"
    :fallback-placements="['top', 'left', 'right']"
    :popper-options="popperOptions"
    :width="330"
    popper-class="reason-panel"
  >
    <slot :mobile="false" />
  </ElPopover>
</template>

<style scoped>
dialog.reason-panel {
  position: fixed;
  inset: auto 0 0;
  margin: 0;
  padding: 0;
  width: 100%;
  max-width: none;
  border-radius: 20px 20px 0 0;
  text-align: left;
  font-size: 14px;
}
.reason-content {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  max-height: 65dvh;
  padding: 12px 18px calc(20px + env(safe-area-inset-bottom));
  overflow-wrap: anywhere;
}
.dialoghead {
  margin-bottom: 0;
  border-bottom: var(--edge);
  padding-bottom: 6px;
}
.dialoghead h2 {
  font-size: 16px;
  margin: 0;
  min-width: 0;
}
.dialoghead button {
  flex: none;
}
:global(.el-popover.el-popper.reason-panel) {
  --el-popover-padding: 16px 18px;
  --el-popover-title-text-color: var(--ink);
  --el-popover-title-font-size: 15px;
  --el-popover-border-radius: 15px;
  --el-bg-color-overlay: var(--surface);
  --el-border-color-lighter: var(--line);
  --el-text-color-regular: var(--ink);
  color: var(--ink);
  text-align: left;
}
:global(.reason-panel .el-popover__title) {
  font-weight: 600;
  line-height: 1.4;
  margin-bottom: 6px;
}
</style>
