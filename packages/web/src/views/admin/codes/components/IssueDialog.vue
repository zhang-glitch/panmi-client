<script setup lang="ts">
import { useCopy } from '@/components/useCopy'
import ActionButton from '@/components/ActionButton.vue'
import AppInput from '@/components/AppInput.vue'
import AppDatePicker from '@/components/AppDatePicker.vue'
import AppSelect from '@/components/AppSelect.vue'
import { computed, ref } from 'vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import { useAction } from '@/modules/admin/useAction'
import { createCode } from '@/api/admin/codes'
import { expiry } from '../code'
const emit = defineEmits<{ close: []; issued: [] }>()
const type = ref<'single' | 'limited'>('single'),
  code = ref(''),
  date = ref(''),
  points = ref(1),
  maxUses = ref(1),
  perUser = ref(1)
const receipt = ref('')
const complete = ref(false)
const { copied, copy, manual } = useCopy()
const { busy, error, run, idempotency } = useAction()
const dirty = computed(
  () => !receipt.value && !!(code.value || date.value || points.value !== 1 || type.value === 'limited'),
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
  if (!date.value || Date.parse(input.expiresAt) <= Date.now()) {
    error.value = '请选择今天或之后的日期'
    return
  }
  run(async () => {
    const result = await createCode(input, idempotency(input))
    // 服务端重放只返回掩码。明码仅在本次弹窗中展示，不写入列表或浏览器存储。
    complete.value = !!result.code
    receipt.value = result.code || '已创建，完整码无法再次查看'
    emit('issued')
  })
}
</script>
<template>
  <FormDialog v-slot="{ close: cancelDialog }" title="创建兑换码" :busy :dirty @close="emit('close')">
    <template v-if="receipt">
      <p v-if="complete">完整码仅此一次，请立即保存</p>
      <div class="receipt">
        <output>{{ receipt }}</output>
        <button v-if="complete" class="quiet" @click="copy(receipt)">
          {{ copied ? '已复制' : '复制兑换码' }}
        </button>
      </div>
      <p v-if="manual" role="status">请选中兑换码手动复制</p>
    </template>
    <form v-else @submit.prevent="submit">
      <fieldset :disabled="busy">
        <label>
          码值（留空随机生成）
          <AppInput
            v-model.trim="code"
            pattern="[A-Za-z0-9\-]+"
            validation-hint="码值只能含英文、数字和连字符"
            maxlength="50"
            autocomplete="off"
          />
        </label>
        <label>
          <span class="required-label">积分</span>
          <AppInput required type="number" min="1" v-model.number="points" />
        </label>
        <label>
          领取限制
          <AppSelect
            v-model="type"
            aria-label="领取限制"
            :options="{ single: '单次', limited: '限量多次' }"
          />
        </label>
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
          有效至（含当日，北京时间）
          <AppDatePicker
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
<style scoped>
.receipt {
  background: var(--bg);
  padding: 16px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
/* 「复制兑换码」与「已复制」等宽，复制时输出框不移动。 */
.receipt button {
  min-width: 5em;
}
.receipt output {
  font:
    600 16px/1.5 Consolas,
    monospace;
  user-select: all;
  min-width: 0;
}
</style>
