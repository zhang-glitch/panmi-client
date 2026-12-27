<script setup lang="ts">
import GuidedField from '@/modules/admin/config/GuidedField.vue'
import CodeValue from './CodeValue.vue'
import ActionButton from '@/components/ActionButton.vue'
import AppInput from '@/components/AppInput.vue'
import AppDatePicker from '@/components/AppDatePicker.vue'
import AppSelect from '@/components/AppSelect.vue'
import { computed, ref } from 'vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import { useAction } from '@/modules/admin/useAction'
import { createCode } from '@/api/admin/codes'
import { expiry, randomCode } from '../code'
const emit = defineEmits<{ close: []; issued: [] }>()
const initialCode = randomCode()
const datePicker = ref<InstanceType<typeof AppDatePicker>>()
const type = ref<'single' | 'limited'>('single'),
  code = ref(initialCode),
  date = ref(''),
  points = ref(1),
  maxUses = ref(1),
  perUser = ref(1)
const receipt = ref<{ code?: string; canReveal: boolean }>()
const { busy, error, run, idempotency } = useAction()
const dirty = computed(
  () =>
    !receipt.value &&
    !!(code.value !== initialCode || date.value || points.value !== 1 || type.value === 'limited'),
)
function past(day: Date) {
  const key = [
    day.getFullYear(),
    String(day.getMonth() + 1).padStart(2, '0'),
    String(day.getDate()).padStart(2, '0'),
  ].join('-')
  return Date.parse(expiry(key)) <= Date.now()
}
function submit() {
  const limited = type.value === 'limited'
  const input = {
    type: type.value,
    points: points.value,
    code: code.value.toUpperCase() || undefined,
    maxUses: limited ? maxUses.value : 1,
    perUser: limited ? perUser.value : 1,
    expiresAt: expiry(date.value),
  }
  // 弹窗可能跨过北京时间零点，提交时再检查一次截止时间。
  if (!(Date.parse(input.expiresAt) > Date.now())) {
    datePicker.value!.reportError('请选择今天或之后的日期')
    return
  }
  run(async () => {
    receipt.value = await createCode(input, idempotency(input))
    emit('issued')
  })
}
</script>
<template>
  <FormDialog v-slot="{ close: cancelDialog }" title="创建兑换码" :busy :dirty @close="emit('close')">
    <template v-if="receipt">
      <p role="status">兑换码已创建{{ receipt.canReveal ? '，可在列表中再次查看' : '' }}</p>
      <CodeValue v-if="receipt.code" :code="receipt.code" />
    </template>
    <form v-else @submit.prevent="submit">
      <fieldset :disabled="busy">
        <GuidedField topic="codes" label="码值" term="码值与领取积分" v-slot="{ id }">
          <AppInput
            :id
            v-model.trim="code"
            placeholder="留空将自动生成新码"
            pattern="[A-Za-z0-9\-]+"
            validation-hint="码值只能含英文、数字和连字符"
            maxlength="50"
            autocomplete="off"
          />
        </GuidedField>
        <label>
          <span class="required-label">积分</span>
          <AppInput
            required
            type="number"
            min="1"
            :max="Number.MAX_SAFE_INTEGER"
            v-model.number="points"
          />
        </label>
        <GuidedField topic="codes" label="领取限制" term="总次数与每人次数" v-slot="{ id }">
          <AppSelect
            :id
            v-model="type"
            aria-label="领取限制"
            :options="{ single: '单次', limited: '限量多次' }"
          />
        </GuidedField>
        <div v-if="type === 'limited'" class="admin-grid">
          <label>
            <span class="required-label">总次数</span>
            <AppInput required min="1" type="number" v-model.number="maxUses" />
          </label>
          <label>
            <span class="required-label">每人次数</span>
            <AppInput required min="1" :max="maxUses" type="number" v-model.number="perUser" />
          </label>
        </div>
        <label>
          <span class="required-label">有效至（含当日，北京时间）</span>
          <AppDatePicker
            ref="datePicker"
            required
            ariaLabel="有效至（含当日，北京时间）"
            v-model="date"
            :disabled="busy"
            :disabled-date="past"
          />
        </label>
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <ActionButton :busy class="primary">确认创建</ActionButton>
        </div>
      </fieldset>
    </form>
  </FormDialog>
</template>
