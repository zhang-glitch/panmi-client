<script setup lang="ts">
import { onDeactivated, ref, useTemplateRef } from 'vue'
import type { Submission } from '@/api/tools'
import StatusDot from '@/components/StatusDot.vue'
import SubmissionReasonPanel from './SubmissionReasonPanel.vue'
import { submissionTone } from './submissionTone'

defineOptions({ inheritAttrs: false })
defineProps<{ entry: Submission; name: string; label: string; hint?: string; admin?: boolean }>()
const open = ref(false)
const trigger = useTemplateRef('trigger')

onDeactivated(() => (open.value = false))
function close() {
  open.value = false
  trigger.value!.focus({ preventScroll: true })
}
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
      @click="open = !open"
    >
      <StatusDot v-bind="$attrs" :type="submissionTone(entry)">
        {{ label }}
      </StatusDot>
    </button>
    <SubmissionReasonPanel
      v-if="open && trigger"
      v-slot="{ mobile }"
      :anchor="trigger"
      :name="name"
      :title="entry.reason ? '退回原因' : '隐藏原因'"
      @close="close"
      @dismiss="open = false"
    >
      <div class="reason-body">
        <template v-if="entry.reason">
          <h3 v-if="mobile">{{ admin ? '拒绝原因' : '退回原因' }}</h3>
          <p>{{ entry.reason }}</p>
        </template>
        <template v-if="entry.hiddenReason">
          <h3 v-if="mobile || entry.reason">隐藏原因</h3>
          <p>{{ entry.hiddenReason }}</p>
        </template>
        <small v-if="hint">{{ hint }}</small>
      </div>
    </SubmissionReasonPanel>
  </template>
  <StatusDot v-else v-bind="$attrs" :type="submissionTone(entry)" :title="hint">{{ label }}</StatusDot>
</template>

<style scoped>
button.reason-trigger {
  min-height: 0;
  position: relative;
  vertical-align: middle;
}
.reason-trigger:is(:hover, :focus-visible, [aria-expanded='true']) .status-dot {
  color: var(--action-color);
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
  .reason-body {
    max-height: calc(65dvh - 80px);
    overflow-wrap: anywhere;
  }
  .reason-body h3 {
    font-size: 15px;
    margin: 14px 0 6px;
  }
  .reason-body p {
    color: var(--secondary);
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
</style>
