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
// 父级按账号重建卡片，旧实例只负责取消旧状态，不抢先请求新用户的余额。
const owner = session.user?.id
const { code, points, status, busy, refresh, checkIn, exchange, revision } = usePoints(() =>
  session.user?.id === owner ? owner : undefined,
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
    <slot />
    <div class="balance-info">
      <BalanceArt />
      <div>
        <button class="link" aria-label="如何赚积分" title="如何赚积分" @click="guide?.showModal()">
          当前积分
          <AppIcon name="info" :size="15" />
        </button>
        <strong class="balance-value">{{ points?.balance ?? '—' }}</strong>
      </div>
    </div>
    <div class="earn-actions">
      <template v-if="points">
        <ActionButton
          class="primary"
          :busy="busy && !redeemDialog?.open"
          :disabled="busy || points.signedToday"
          @click="checkIn"
        >
          <template v-if="points.signedToday">
            <AppIcon name="check" :size="16" />
            今日已签到
          </template>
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
      <span class="reward">
        <button class="link" @click="emit('submitTool')">
          <AppIcon name="plus" :size="16" />
          提交工具
        </button>
      </span>
    </div>
  </section>
  <SuccessFeedback v-model="feedback" />
  <p role="alert" v-if="status && !code">{{ status }}</p>
  <dialog ref="guide" aria-label="如何赚积分">
    <div class="dialoghead">
      <h2>如何赚积分</h2>
      <button class="plain" type="button" aria-label="关闭" @click="guide?.close()">
        <AppIcon name="close" :size="20" />
      </button>
    </div>
    <p>
      每天可签到一次，北京时间零点重置。也可以使用兑换码获得积分。
      <template v-if="!session.isAdmin && site.config?.points?.toolApproved">
        提交工具首次被采纳，每个工具奖励 {{ site.config.points.toolApproved }} 积分。
      </template>
    </p>
    <button class="primary" @click="guide?.close()">知道了</button>
  </dialog>
  <dialog
    class="entry-dialog"
    ref="redeemDialog"
    aria-label="输入兑换码"
    @cancel="busy && $event.preventDefault()"
  >
    <form @submit.prevent="exchange">
      <div class="dialoghead">
        <h2>输入兑换码</h2>
        <button
          class="plain"
          type="button"
          aria-label="关闭"
          :disabled="busy"
          @click="redeemDialog?.close()"
        >
          <AppIcon name="close" :size="20" />
        </button>
      </div>
      <div class="redeem-body">
        <AppInput
          autofocus
          required
          maxlength="50"
          pattern="[A-Za-z0-9\-]+"
          aria-label="兑换码"
          :aria-invalid="status && code ? true : undefined"
          :aria-errormessage="status && code ? 'redeem-error' : undefined"
          validation-hint="仅支持英文字母、数字和连字符"
          placeholder="输入或粘贴兑换码"
          autocomplete="off"
          :disabled="busy"
          v-model.trim="code"
        />
        <p id="redeem-error" class="input-problem" role="alert" v-if="status && code">{{ status }}</p>
      </div>
      <div class="buttonrow">
        <button type="button" :disabled="busy" @click="redeemDialog?.close()">取消</button>
        <ActionButton class="primary" :busy="busy">兑换积分</ActionButton>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.redeem-body {
  padding: 4px var(--form-pad) 20px;
  overflow-y: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}
</style>
