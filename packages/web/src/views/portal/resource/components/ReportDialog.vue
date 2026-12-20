<script setup lang="ts">
import AppTextarea from '@/components/AppTextarea.vue'
import AppRadioGroup from '@/components/AppRadioGroup.vue'
import BrandLoading from '@/components/BrandLoading.vue'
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
</script>
<template>
  <div class="issue">
    <small v-if="sent || status === 'pending'">已举报，待处理</small>
    <small v-else-if="status === 'resolved' || status === 'ignored'">举报已处理</small>
    <button v-else @click="modal?.showModal()">举报问题</button>
    <dialog ref="modal" aria-label="举报问题" @cancel="busy && $event.preventDefault()">
      <form class="stack" @submit.prevent="submit">
        <h2>举报问题</h2>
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
        <AppTextarea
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
            <BrandLoading compact v-if="busy" />
            <template v-else>提交举报</template>
          </button>
        </div>
      </form>
    </dialog>
  </div>
</template>
