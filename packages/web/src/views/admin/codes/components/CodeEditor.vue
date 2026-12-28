<script setup lang="ts">
import GuidedField from '@/modules/admin/config/GuidedField.vue'
import CodeValue from './CodeValue.vue'
import ActionButton from '@/components/ActionButton.vue'
import AppInput from '@/components/AppInput.vue'
import AppDatePicker from '@/components/AppDatePicker.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import CodeSummary from './CodeSummary.vue'
import { computed, ref } from 'vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import { useAction } from '@/modules/admin/useAction'
import { createCode, updateCode, type Code, type Limit } from '@/api/admin/codes'
import { expiry, randomCode } from '../code'
const { row } = defineProps<{ row?: Code }>()
const emit = defineEmits<{ close: []; issued: []; updated: [row: Code] }>()
const initialCode = row ? '' : randomCode()
const initialDate = row
  ? new Date(Date.parse(row.expiresAt) - 1).toLocaleDateString('sv-SE', {
      timeZone: 'Asia/Shanghai',
    })
  : ''
const datePicker = ref<InstanceType<typeof AppDatePicker>>()
const code = ref(initialCode)
const date = ref(initialDate)
const points = ref(row?.points ?? 1)
const uses = ref<number | ''>(row?.maxUses || '')
const enabled = ref(!row?.disabled)
const receipt = ref<{ code?: string; canReveal: boolean }>()
const { busy, error, run, idempotency } = useAction()
const dirty = computed(
  () =>
    !receipt.value &&
    (code.value !== initialCode ||
      date.value !== initialDate ||
      points.value !== (row?.points ?? 1) ||
      uses.value !== (row?.maxUses || '') ||
      enabled.value !== !row?.disabled),
)
// 旧码单独设置过个人额度时，只改积分和日期不应放宽原来的限制。
const keepLegacy = computed(() => !!row && row.perUser !== row.maxUses && uses.value === row.maxUses)
function past(day: Date) {
  const key = [
    day.getFullYear(),
    String(day.getMonth() + 1).padStart(2, '0'),
    String(day.getDate()).padStart(2, '0'),
  ].join('-')
  return Date.parse(expiry(key)) <= Date.now()
}
function submit() {
  const maxUses = uses.value === '' ? 0 : Number(uses.value)
  const input: Limit = {
    type: maxUses === 1 ? 'single' : 'limited',
    points: points.value,
    maxUses,
    perUser: keepLegacy.value ? row!.perUser : maxUses,
    expiresAt:
      row && date.value === initialDate ? new Date(row.expiresAt).toISOString() : expiry(date.value),
  }
  if (!(Date.parse(input.expiresAt) > Date.now())) {
    datePicker.value!.reportError('请选择今天或之后的日期')
    return
  }
  run(async (signal) => {
    if (row) {
      const changes = row.disabled && enabled.value ? { ...input, disabled: false } : input
      const saved = await updateCode(row.id, changes)
      if (!signal.aborted) emit('updated', saved.row ?? { ...row, ...changes })
    } else {
      const body = { ...input, code: code.value.toUpperCase() || undefined }
      receipt.value = await createCode(body, idempotency(body))
      if (!signal.aborted) emit('issued')
    }
  })
}
</script>
<template>
  <FormDialog
    :error
    v-slot="{ close: cancelDialog }"
    :title="row ? '编辑兑换码' : '创建兑换码'"
    :busy
    :dirty
    @close="emit('close')"
  >
    <template v-if="receipt">
      <p role="status">兑换码已创建{{ receipt.canReveal ? '，可在列表中再次复制' : '' }}</p>
      <CodeValue v-if="receipt.code" :code="receipt.code" />
    </template>
    <form v-else @submit.prevent="submit">
      <fieldset :disabled="busy">
        <div v-if="row" class="context-note">
          <CodeSummary :row />
          码值创建后不可修改，设置仅对之后的领取生效。
          <label v-if="row.disabled" class="switch">
            <AppSwitch v-model="enabled" aria-label="重新启用" />
            重新启用
          </label>
        </div>
        <GuidedField v-else topic="codes" label="码值" term="码值与领取积分" v-slot="{ id }">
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
        <div class="limits">
          <label>
            <span class="required-label">每次领取积分</span>
            <AppInput
              required
              type="number"
              min="1"
              :max="Number.MAX_SAFE_INTEGER"
              v-model.number="points"
            />
          </label>
          <GuidedField topic="codes" label="领取次数" v-slot="{ id }">
            <AppInput
              :id
              type="number"
              placeholder="留空不限次数"
              :min="Math.max(1, row?.used || 0)"
              :max="Number.MAX_SAFE_INTEGER"
              v-model.number="uses"
            />
          </GuidedField>
        </div>
        <small>
          <span v-if="row?.used" class="used-note">已领取 {{ row.used }} 次。</span>
          <template v-if="keepLegacy">
            原码每人限领 {{ row!.perUser }} 次，修改总次数后取消个人限制。
          </template>
          <template v-else>
            {{
              uses === '' ? '不限总次数，同一账号也可重复领取。' : '所有账号共用总次数，留空可无限领取。'
            }}
          </template>
        </small>
        <label>
          <span class="required-label">过期时间（含当日，北京时间）</span>
          <AppDatePicker
            ref="datePicker"
            required
            ariaLabel="过期时间（含当日，北京时间）"
            v-model="date"
            :disabled="busy"
            :disabled-date="past"
          />
        </label>
        <div class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <ActionButton :busy class="primary" :disabled="!!row && !dirty">
            {{ row ? '保存修改' : '确认创建' }}
          </ActionButton>
        </div>
      </fieldset>
    </form>
  </FormDialog>
</template>
<style scoped>
.limits {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  align-items: start;
}
.limits + small {
  margin-top: -6px;
}
.context-note :deep(.code-summary) {
  margin-bottom: 6px;
}
@media (max-width: 420px) {
  .limits {
    grid-template-columns: 1fr;
  }
}
</style>
