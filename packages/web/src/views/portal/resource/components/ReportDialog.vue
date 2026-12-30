<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
import StatusDot from '@/components/StatusDot.vue'
import AppIcon from '@/components/AppIcon.vue'
import ActionButton from '@/components/ActionButton.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import AppRadioGroup from '@/components/AppRadioGroup.vue'
import { ref } from 'vue'
import type { ResourceSummary } from '@panmi/shared'
import { useReport } from '../composables/useReport'
const props = defineProps<{ resourceId: string; status: ResourceSummary['reportStatus'] }>()
const emit = defineEmits<{ refresh: [] }>()
const modal = ref<HTMLDialogElement>()
const { busy, sent, error, reason, description, submit } = useReport(
  props,
  () => modal.value?.close(),
  () => emit('refresh'),
)
function openReport() {
  error.value = ''
  modal.value?.showModal()
}
</script>
<template>
  <div class="issue">
    <StatusDot v-if="sent || status === 'pending'" type="warning">已举报，待处理</StatusDot>
    <StatusDot v-else-if="status === 'resolved' || status === 'ignored'" type="success">
      举报已处理
    </StatusDot>
    <button v-else class="link auxiliary" type="button" aria-haspopup="dialog" @click="openReport">
      <AppIcon name="feedback" :size="16" />
      举报问题
    </button>
  </div>
  <dialog
    class="report-dialog"
    ref="modal"
    aria-label="举报问题"
    @cancel="busy && $event.preventDefault()"
  >
    <form class="stack" @submit.prevent="submit">
      <div class="dialoghead">
        <h2>举报问题</h2>
        <button class="plain" type="button" aria-label="关闭" :disabled="busy" @click="modal?.close()">
          <AppIcon name="close" :size="20" />
        </button>
      </div>
      <AppRadioGroup
        v-model="reason"
        :disabled="busy"
        aria-label="举报原因"
        :options="{
          invalid: '链接失效',
          password: '提取码错误',
          mismatch: '内容不符',
          other: '其他',
        }"
      />
      <label v-if="reason === 'other'">
        <span class="required-label">问题说明</span>
        <AppTextarea
          required
          maxlength="300"
          show-word-limit
          aria-label="问题说明"
          v-model.trim="description"
          :class="{ 'near-limit': description.length >= 270 }"
          :disabled="busy"
          placeholder="请描述遇到的问题"
        />
      </label>
      <p v-if="error" role="alert">{{ error }}</p>
      <ActionGroup class="buttonrow">
        <button type="button" :disabled="busy" @click="modal?.close()">取消</button>
        <ActionButton
          class="primary"
          busy-text="提交中"
          :busy="busy"
          :disabled="reason === 'other' && !description"
        >
          提交举报
        </ActionButton>
      </ActionGroup>
    </form>
  </dialog>
</template>
