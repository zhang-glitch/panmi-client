<script setup lang="ts">
import { ref } from 'vue'
import ActionButton from '@/components/ActionButton.vue'
import AppInput from '@/components/AppInput.vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import { useAction } from '@/modules/admin/useAction'
import { setCodePoints, type Code } from '@/api/admin/codes'
import CodeSummary from './CodeSummary.vue'
import { status } from '../code'
const props = defineProps<{ row: Code }>()
const emit = defineEmits<{ close: []; updated: [points: number] }>()
const points = ref(props.row.points)
const { busy, error, run } = useAction()
function save() {
  run(async () => {
    await setCodePoints(props.row.id, points.value)
    emit('updated', points.value)
  })
}
</script>
<template>
  <FormDialog
    title="修改领取积分"
    :busy
    :dirty="points !== row.points"
    @close="emit('close')"
    v-slot="{ close }"
  >
    <form @submit.prevent="save">
      <fieldset :disabled="busy">
        <CodeSummary :row />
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
        <small class="points-note">
          {{
            status(row) === '可领取'
              ? '仅对之后的领取生效，已领取的积分不变。'
              : '此码已不可领取，修改积分不会重新启用或补发。'
          }}
        </small>
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="dialog-actions">
          <button type="button" class="quiet" @click="close">取消</button>
          <ActionButton class="primary" :busy :disabled="points === row.points">保存修改</ActionButton>
        </div>
      </fieldset>
    </form>
  </FormDialog>
</template>
<style scoped>
.points-note {
  color: var(--muted);
  line-height: 1.6;
}
</style>
