<script setup lang="ts">
import { onDeactivated, ref, useId, useTemplateRef, watchPostEffect } from 'vue'
import type { Submission } from '@/api/tools'
import AppIcon from '@/components/AppIcon.vue'
import StatusDot from '@/components/StatusDot.vue'
import { submissionTone } from './submissionTone'

defineOptions({ inheritAttrs: false })
defineProps<{ entry: Submission; name: string; label: string; hint?: string; admin?: boolean }>()
const title = useId()
const open = ref(false)
const trigger = useTemplateRef('trigger')
const panel = useTemplateRef('panel')

// 对话框按需挂载到顶层，虚拟列表只测量原来的行。离开缓存页面时一并释放滚动锁。
onDeactivated(() => (open.value = false))
watchPostEffect((cleanup) => {
  const dialog = panel.value
  if (!dialog) return
  dialog.showModal()
  const position = () => {
    const anchor = trigger.value!.getBoundingClientRect()
    const below = anchor.bottom + 6
    const above = anchor.top - dialog.offsetHeight - 6
    const fits = below + dialog.offsetHeight <= window.innerHeight - 12
    dialog.style.setProperty('--anchor-x', anchor.left + anchor.width / 2 + 'px')
    dialog.style.setProperty('--anchor-y', Math.max(12, fits ? below : above) + 'px')
  }
  position()
  window.addEventListener('resize', position)
  cleanup(() => {
    window.removeEventListener('resize', position)
    dialog.close()
  })
})
</script>

<template>
  <template v-if="entry.reason || entry.hiddenReason">
    <button
      ref="trigger"
      type="button"
      class="reason-trigger"
      aria-haspopup="dialog"
      :aria-expanded="open"
      :aria-label="label + '，查看' + name + '的原因'"
      @click="open = true"
    >
      <StatusDot v-bind="$attrs" :type="submissionTone(entry)">
        <span>{{ label }}</span>
      </StatusDot>
    </button>
    <Teleport v-if="open" to="body">
      <dialog
        ref="panel"
        class="reason-panel"
        :aria-labelledby="title"
        @close="open = false"
        @click.self="panel!.close()"
      >
        <div class="reason-content">
          <div class="dialoghead">
            <h2 :id="title">{{ name }}</h2>
            <button type="button" class="plain" aria-label="关闭" autofocus @click="panel!.close()">
              <AppIcon name="close" :size="20" />
            </button>
          </div>
          <div class="reason-body">
            <template v-if="entry.reason">
              <h3>{{ admin ? '拒绝原因' : '退回原因' }}</h3>
              <p>{{ entry.reason }}</p>
            </template>
            <template v-if="entry.hiddenReason">
              <h3>隐藏原因</h3>
              <p>{{ entry.hiddenReason }}</p>
            </template>
            <small v-if="hint">{{ hint }}</small>
          </div>
        </div>
      </dialog>
    </Teleport>
  </template>
  <StatusDot v-else v-bind="$attrs" :type="submissionTone(entry)" :title="hint">{{ label }}</StatusDot>
</template>

<style scoped>
button.reason-trigger {
  min-height: 0;
  position: relative;
  vertical-align: middle;
}
.reason-trigger .status-dot > span {
  text-decoration: underline dotted;
  text-underline-offset: 4px;
}
.reason-trigger:is(:hover, :focus-visible, [aria-expanded='true']) .status-dot {
  color: var(--action-color);
}
.reason-panel {
  --width: min(330px, 100vw - 24px);
  position: fixed;
  inset: var(--anchor-y) auto auto
    clamp(12px, var(--anchor-x) - var(--width) / 2, 100% - var(--width) - 12px);
  margin: 0;
  padding: 0;
  width: var(--width);
  border-radius: 15px;
  text-align: left;
  font-size: 14px;
}
.reason-content {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  max-height: 65dvh;
  padding: 12px 18px 18px;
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
  max-height: 16dvh;
  overflow: auto;
}
.reason-body {
  overflow: auto;
  overscroll-behavior: contain;
}
.reason-body h3 {
  font-size: 14px;
  margin: 12px 0 4px;
}
.reason-body p {
  white-space: pre-wrap;
  margin: 0;
  line-height: 1.7;
}
.reason-body small {
  display: block;
  margin-top: 12px;
  color: var(--muted);
}
@media (min-width: 721px) {
  .reason-panel::backdrop {
    background: transparent;
  }
}
@media (max-width: 720px), (pointer: coarse) {
  /* 扩大触控区，不增加行高。 */
  .reason-trigger::after {
    content: '';
    position: absolute;
    inset: 50% 0 auto;
    transform: translateY(-50%);
    height: 44px;
  }
}
@media (max-width: 720px) {
  .reason-panel {
    inset: auto 0 0;
    width: 100%;
    max-width: none;
    border-radius: 20px 20px 0 0;
  }
  .reason-content {
    padding-bottom: calc(20px + env(safe-area-inset-bottom));
  }
}
</style>
