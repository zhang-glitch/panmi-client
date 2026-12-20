<script setup lang="ts">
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
</script>
<template>
  <FormDialog
    v-slot="{ close: cancelDialog }"
    title="处理举报"
    :busy
    :dirty="!!reason || !!action"
    @close="emit('close')"
  >
    <ReportSummary :report />
    <form @submit.prevent="submit">
      <fieldset :disabled="busy || stale">
        <div v-if="!stale">
          <button v-if="!link" type="button" class="quiet" @click="inspect">查看链接</button>
          <template v-else-if="link.available">
            <p class="inspection">{{ link.url }}</p>
            <p v-if="link.extractionCode">提取码 {{ link.extractionCode }}</p>
            <button type="button" @click="link = undefined">收起链接</button>
          </template>
          <p v-else>资源链接已不可用</p>
        </div>
        <label>
          处理方式
          <AppSelect
            v-model="action"
            aria-label="处理方式"
            placeholder="请选择处理方式"
            :options="actions"
          />
        </label>
        <label>
          处理理由
          <AppTextarea
            class="record-reason"
            v-model.trim="reason"
            placeholder="填写内部处理理由，举报人仅收到处理结论"
            required
          />
        </label>
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <button class="primary" :disabled="!action || !reason">
            {{ action ? '确认' + actions[action] : '确认处理' }}
          </button>
        </div>
      </fieldset>
    </form>
    <button v-if="stale" class="quiet" @click="emit('reload', '请核对最新举报状态')">
      放弃本次输入并刷新列表
    </button>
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
