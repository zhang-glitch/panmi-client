<script setup lang="ts">
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import ActionButton from '@/components/ActionButton.vue'
import AppInput from '@/components/AppInput.vue'
import { ref, watch } from 'vue'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
import AppIcon from '@/components/AppIcon.vue'
import BalanceArt from './BalanceArt.vue'
import { usePoints } from '../composables/usePoints'

const session = useSessionStore()
const site = useSiteStore()
const emit = defineEmits<{ changed: []; submitTool: [] }>()
const { code, points, status, busy, refresh, checkIn, exchange, revision } = usePoints(
  () => session.user?.id,
)
const retrying = ref(false)
async function retry() {
  retrying.value = true
  try {
    await refresh()
  } finally {
    retrying.value = false
  }
}
const feedback = ref('')
const redeemDialog = ref<HTMLDialogElement>()
const guide = ref<HTMLDialogElement>()
function openRedeem() {
  status.value = ''
  redeemDialog.value?.showModal()
}
watch(revision, () => {
  feedback.value = status.value
  status.value = ''
  redeemDialog.value?.close()
  session.inboxRevision++
  emit('changed')
})
</script>
<template>
  <section class="balance-card" :aria-busy="busy" aria-label="积分账户">
    <div>
      <span>当前积分</span>
      <strong class="balance-value">{{ points?.balance ?? '—' }}</strong>
      <button class="link" @click="guide?.showModal()">
        如何赚积分
        <AppIcon name="arrow" :size="16" />
      </button>
    </div>
    <BalanceArt />
    <div class="earn-actions">
      <template v-if="points">
        <ActionButton
          class="primary"
          :busy="busy && !redeemDialog?.open"
          :disabled="busy || points.signedToday"
          @click="checkIn"
        >
          <template v-if="points.signedToday">今日已签到</template>
          <template v-else>
            每日签到
            <template v-if="site.config?.points?.signin">+{{ site.config.points.signin }} 积分</template>
          </template>
        </ActionButton>
        <button class="quiet" :disabled="busy" @click="openRedeem">输入兑换码</button>
      </template>
      <ActionButton v-else-if="status || retrying" class="quiet" :busy="busy" @click="retry">
        刷新积分
      </ActionButton>
    </div>
  </section>
  <p class="reward">
    <button class="link" @click="emit('submitTool')">提交工具</button>
    <template v-if="site.config?.points?.toolApproved">
      被采纳 +{{ site.config.points.toolApproved }} 积分
    </template>
  </p>
  <SuccessFeedback v-model="feedback" />
  <p role="alert" v-if="status && !code">{{ status }}</p>
  <dialog ref="guide" aria-label="如何赚积分">
    <h2>如何赚积分</h2>
    <p>
      每天可签到一次，北京时间零点重置。也可以使用兑换码，或提交工具，在首次被采纳后按站点规则获得积分。
    </p>
    <button class="primary" @click="guide?.close()">知道了</button>
  </dialog>
  <dialog ref="redeemDialog" aria-label="输入兑换码" @cancel="busy && $event.preventDefault()">
    <form @submit.prevent="exchange">
      <h2>输入兑换码</h2>
      <label>
        兑换码
        <AppInput
          required
          maxlength="50"
          pattern="[A-Za-z0-9\-]+"
          placeholder="输入兑换码"
          autocomplete="off"
          :disabled="busy"
          v-model.trim="code"
        />
      </label>
      <p role="alert" v-if="status && code">{{ status }}</p>
      <div class="buttonrow">
        <button type="button" :disabled="busy" @click="redeemDialog?.close()">取消</button>
        <ActionButton class="primary" :busy="busy" :disabled="!code">兑换积分</ActionButton>
      </div>
    </form>
  </dialog>
</template>
