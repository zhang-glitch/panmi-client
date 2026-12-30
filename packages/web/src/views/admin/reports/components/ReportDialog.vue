<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
import GuidedField from '@/modules/admin/config/GuidedField.vue'
import { ref } from 'vue'
import ActionButton from '@/components/ActionButton.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import AppSelect from '@/components/AppSelect.vue'
import ReportSummary from './ReportSummary.vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import type { Report } from '@/api/admin/reports'
import { actions, useResolution } from '../composables/useResolution'
const props = defineProps<{ report: Report }>()
const emit = defineEmits<{ close: []; reload: [message: string] }>()
const { busy, error, stale, reason, action, link, inspect, submit } = useResolution(
  props.report,
  (message) => emit('reload', message),
)
const inspecting = ref(false)
async function checkLink() {
  inspecting.value = true
  try {
    await inspect()
  } finally {
    inspecting.value = false
  }
}
</script>
<template>
  <FormDialog
    :error
    v-slot="{ close: cancelDialog }"
    title="处理举报"
    :busy
    :dirty="!!reason || !!action"
    @close="emit('close')"
  >
    <ReportSummary class="context-note" :report />
    <form @submit.prevent="submit">
      <fieldset :disabled="busy || stale">
        <div v-if="!stale">
          <ActionButton
            v-if="!link"
            type="button"
            class="quiet"
            :busy="busy && inspecting"
            @click="checkLink"
          >
            查看链接
          </ActionButton>
          <template v-else-if="link.available">
            <p class="inspection" tabindex="0">{{ link.url }}</p>
            <p v-if="link.extractionCode">
              提取码
              <b style="user-select: all">{{ link.extractionCode }}</b>
            </p>
            <button type="button" @click="link = undefined">收起链接</button>
          </template>
          <p v-else>资源链接已不可用</p>
        </div>
        <GuidedField topic="reports" label="处理方式" required term="隐藏、删除与忽略" v-slot="{ id }">
          <AppSelect
            :id
            v-model="action"
            aria-label="处理方式"
            placeholder="请选择处理方式"
            :options="actions"
          />
        </GuidedField>
        <label>
          <span class="required-label">处理理由</span>
          <AppTextarea
            class="record-reason"
            v-model.trim="reason"
            placeholder="填写内部处理理由，举报人仅收到处理结论"
            required
          />
        </label>
        <ActionGroup v-if="!stale" class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <ActionButton
            :busy="busy && !inspecting"
            class="primary"
            :class="{ destructive: action === 'hide' || action === 'delete' }"
            :disabled="!action || !reason"
          >
            {{ action ? '确认' + actions[action] : '确认处理' }}
          </ActionButton>
        </ActionGroup>
      </fieldset>
    </form>
    <ActionGroup v-if="stale" class="dialog-actions">
      <button class="primary destructive" @click="emit('reload', '请核对最新举报状态')">
        放弃本次输入并刷新列表
      </button>
    </ActionGroup>
  </FormDialog>
</template>
<style scoped>
.inspection {
  background: var(--weak);
  padding: 12px;
  border-radius: 12px;
  color: var(--ink);
  user-select: all;
  overflow-wrap: anywhere;
}
</style>
