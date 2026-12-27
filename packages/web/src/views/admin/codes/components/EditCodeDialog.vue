<script setup lang="ts">
import { computed, ref } from 'vue'
import GuidedField from '@/modules/admin/config/GuidedField.vue'
import ActionButton from '@/components/ActionButton.vue'
import AppInput from '@/components/AppInput.vue'
import AppDatePicker from '@/components/AppDatePicker.vue'
import AppSelect from '@/components/AppSelect.vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import { useAction } from '@/modules/admin/useAction'
import { updateCode, type Code, type Limit } from '@/api/admin/codes'
import CodeSummary from './CodeSummary.vue'
import { expiry, status } from '../code'
const props = defineProps<{ row: Code }>()
const emit = defineEmits<{ close: []; updated: [row: Code] }>()
const datePicker = ref<InstanceType<typeof AppDatePicker>>()
// 截止日是北京时间次日零时，回退 1 毫秒取到当天日期。
const initialDate = new Date(Date.parse(props.row.expiresAt) - 1).toLocaleDateString('sv-SE', {
  timeZone: 'Asia/Shanghai',
})
const type = ref(props.row.type)
const points = ref(props.row.points)
const maxUses = ref(props.row.maxUses)
const perUser = ref(props.row.perUser)
const date = ref(initialDate)
const { busy, error, run } = useAction()
const dirty = computed(
  () =>
    type.value !== props.row.type ||
    points.value !== props.row.points ||
    maxUses.value !== props.row.maxUses ||
    perUser.value !== props.row.perUser ||
    date.value !== initialDate,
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
  const input: Limit = {
    type: type.value,
    points: points.value,
    maxUses: limited ? maxUses.value : 1,
    perUser: limited ? perUser.value : 1,
    expiresAt: expiry(date.value),
  }
  if (!(Date.parse(input.expiresAt) > Date.now())) {
    datePicker.value!.reportError('请选择今天或之后的日期')
    return
  }
  run(async () => {
    await updateCode(props.row.id, input)
    emit('updated', { ...props.row, ...input })
  })
}
</script>
<template>
  <FormDialog title="编辑兑换码" :busy :dirty @close="emit('close')" v-slot="{ close }">
    <form @submit.prevent="submit">
      <fieldset :disabled="busy">
        <CodeSummary :row />
        <p class="edit-note">
          码值创建后不可修改，其余字段均可调整。仅对之后的领取生效，已领取的积分不变。
          <template v-if="status(row) !== '可领取'">此码当前不可领取，修改不会重新启用或补发。</template>
        </p>
        <div class="admin-grid">
          <label>
            <span class="required-label">每次领取积分</span>
            <AppInput
              v-model.number="points"
              type="number"
              required
              min="1"
              :max="Number.MAX_SAFE_INTEGER"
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
        </div>
        <div v-if="type === 'limited'" class="admin-grid">
          <label>
            <span class="required-label">总次数</span>
            <AppInput
              required
              :min="Math.max(1, row.used)"
              type="number"
              v-model.number="maxUses"
              :validation-hint="row.used ? '不得小于已领取次数 ' + row.used : undefined"
            />
            <small v-if="row.used" class="used-note">
              已领取 {{ row.used }} 次，总次数不能低于已领取数
            </small>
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
          <button type="button" class="quiet" @click="close">取消</button>
          <ActionButton class="primary" :busy :disabled="!dirty">保存修改</ActionButton>
        </div>
      </fieldset>
    </form>
  </FormDialog>
</template>
<style scoped>
.edit-note {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.6;
  margin: 10px 0 14px;
}
.used-note {
  color: var(--muted);
  font-size: 12px;
  margin-top: 4px;
  display: block;
}
</style>
