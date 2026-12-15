<script setup lang="ts">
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
const { busy, error, run, idempotency } = useAction()
const dirty = computed(
  () => !receipt.value && !!(code.value || date.value || points.value !== 1 || type.value === 'limited'),
)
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
  if (Date.parse(input.expiresAt) <= Date.now()) {
    error.value = '请选择今天或之后的日期'
    return
  }
  run(async () => {
    const result = await createCode(input, idempotency(input))
    // 服务端重放只返回掩码。明码仅在本次弹窗中展示，不写入列表或浏览器存储。
    receipt.value = result.code || '已创建，完整码无法再次查看'
    emit('issued')
  })
}
</script>
<template>
  <FormDialog title="创建兑换码" :busy :dirty @close="emit('close')">
    <template v-if="receipt">
      <p>完整码仅此一次，请立即保存</p>
      <output>{{ receipt }}</output>
    </template>
    <form v-else @submit.prevent="submit">
      <fieldset :disabled="busy">
        <label>
          码值（留空随机生成）
          <input v-model.trim="code" pattern="[A-Za-z0-9\-]+" maxlength="50" autocomplete="off" />
        </label>
        <label>
          积分
          <input required type="number" min="1" v-model.number="points" />
        </label>
        <label>
          领取限制
          <select v-model="type">
            <option value="single">单次</option>
            <option value="limited">限量多次</option>
          </select>
        </label>
        <div v-if="type === 'limited'" class="admin-grid">
          <label>
            总次数
            <input required min="1" type="number" v-model.number="maxUses" />
          </label>
          <label>
            每人次数
            <input required min="1" :max="maxUses" type="number" v-model.number="perUser" />
          </label>
        </div>
        <label>
          有效至（含当日，北京时间）
          <input required type="date" v-model="date" />
        </label>
        <p v-if="error" role="alert">{{ error }}</p>
        <button class="primary">确认创建</button>
      </fieldset>
    </form>
  </FormDialog>
</template>
