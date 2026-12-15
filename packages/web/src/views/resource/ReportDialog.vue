<script setup lang="ts">
import { ref, watch } from 'vue'
import { errorMessage } from '@/api/http'
import { reportResource } from '@/api/resource'
import { ApiError, type ReportReason, type ResourceSummary } from '@panmi/shared'

const props = defineProps<{ resourceId: string; status: ResourceSummary['reportStatus'] }>()
const emit = defineEmits<{ refresh: [] }>()
const modal = ref<HTMLDialogElement>()
const busy = ref(false)
const sent = ref(false)
const error = ref('')
const reason = ref<ReportReason>('invalid')
const description = ref('')
// 只在举报内容变更时换键，网络失败后可安全重试原表单。
let key = crypto.randomUUID()
watch([reason, description], () => (key = crypto.randomUUID()))
async function submit() {
  if (busy.value || sent.value || props.status !== 'none') return
  if (reason.value === 'other' && !description.value) return
  busy.value = true
  error.value = ''
  try {
    await reportResource(props.resourceId, reason.value, description.value, key)
    sent.value = true
    modal.value?.close()
  } catch (e) {
    // 已在其他窗口举报时重新读取最新处理状态。
    if (e instanceof ApiError && e.code === 'REPORT_EXISTS') emit('refresh')
    else error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="issue">
    <small v-if="sent || status === 'pending'">已举报，待处理</small>
    <small v-else-if="status === 'resolved' || status === 'ignored'">举报已处理</small>
    <button v-else @click="modal?.showModal()">举报问题</button>
    <dialog ref="modal" aria-label="举报问题" @cancel="busy && $event.preventDefault()">
      <form class="stack" @submit.prevent="submit">
        <h2>举报问题</h2>
        <label
          :key="k"
          v-for="(name, k) in {
            invalid: '链接失效',
            password: '提取码错误',
            mismatch: '内容不符',
            other: '其他',
          }"
        >
          <input type="radio" v-model="reason" :value="k" :disabled="busy" />
          {{ name }}
        </label>
        <textarea
          v-if="reason === 'other'"
          required
          maxlength="300"
          aria-label="问题说明"
          v-model.trim="description"
          :disabled="busy"
          placeholder="请描述遇到的问题"
        />
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="buttonrow">
          <button type="button" :disabled="busy" @click="modal?.close()">取消</button>
          <button class="primary" :disabled="busy || (reason === 'other' && !description)">
            提交举报
          </button>
        </div>
      </form>
    </dialog>
  </div>
</template>
