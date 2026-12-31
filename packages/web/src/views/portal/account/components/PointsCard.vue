<script setup lang="ts">
import StatusDot from '@/components/StatusDot.vue'
import ActionGroup from '@/components/ActionGroup.vue'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import ActionButton from '@/components/ActionButton.vue'
import AppInput from '@/components/AppInput.vue'
import { ref, watch } from 'vue'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
import AppIcon from '@/components/AppIcon.vue'
import AccountIdentity from './AccountIdentity.vue'
import BalanceArt from './BalanceArt.vue'
import { usePoints } from '../composables/usePoints'

defineProps<{ overview?: boolean }>()
const session = useSessionStore()
const site = useSiteStore()
const emit = defineEmits<{ changed: []; submitTool: [] }>()
// 父级按账号重建卡片，旧实例只负责取消旧状态，不抢先请求新用户的余额。
const owner = session.user?.id
const { code, codeError, points, status, receipt, busy, refresh, checkIn, exchange, revision } =
  usePoints(() => (session.user?.id === owner ? owner : undefined))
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
  codeError.value = ''
  status.value = ''
  redeemDialog.value?.showModal()
}
// 余额查询单独失败时只保留包含回执的常驻消息，避免同时出现两种提示。
watch(status, (message) => {
  if (message && !points.value) feedback.value = ''
})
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
    <AccountIdentity v-if="overview">
      <button class="profile-points" aria-label="如何赚积分" @click="guide?.showModal()">
        <AppIcon name="points" :size="16" />
        <span class="balance-value">{{ points?.balance ?? '—' }}</span>
        积分
        <AppIcon name="info" :size="14" />
      </button>
    </AccountIdentity>
    <div v-else class="balance-info">
      <BalanceArt />
      <div>
        <button class="link auxiliary" aria-label="如何赚积分" @click="guide?.showModal()">
          当前积分
          <AppIcon name="info" :size="15" />
        </button>
        <strong class="balance-value">{{ points?.balance ?? '—' }}</strong>
      </div>
    </div>
    <div class="earn-actions">
      <template v-if="points">
        <span v-if="overview && points.signedToday" class="signed" role="status">
          <AppIcon name="check" :size="22" />
          今日已签到
        </span>
        <StatusDot v-else-if="points.signedToday" class="signed" role="status" type="success">
          今日已签到
        </StatusDot>
        <ActionButton
          v-else
          :class="overview ? 'profile-sign' : 'primary'"
          :busy="busy && !redeemDialog?.open"
          :disabled="busy"
          @click="checkIn"
        >
          <template v-if="overview">
            <AppIcon name="calendar" :size="22" />
            <span>
              每日签到
              <template v-if="site.config?.points?.signin">+{{ site.config.points.signin }}</template>
            </span>
          </template>
          <template v-else>
            每日签到
            <template v-if="site.config?.points?.signin">+{{ site.config.points.signin }} 积分</template>
          </template>
        </ActionButton>
        <button class="quiet" aria-haspopup="dialog" :disabled="busy" @click="openRedeem">
          <AppIcon name="codes" :size="overview ? 22 : 17" />
          输入兑换码
        </button>
      </template>
      <ActionButton v-else-if="status || retrying" class="quiet" :busy="busy" @click="retry">
        <AppIcon v-if="overview" name="retry" :size="22" />
        刷新积分
      </ActionButton>
      <span v-if="site.config?.tools.categories.length" class="reward">
        <button class="quiet" aria-haspopup="dialog" @click="emit('submitTool')">
          <AppIcon :name="overview ? 'upload' : 'plus'" :size="overview ? 22 : 16" />
          {{ session.isAdmin ? '发布工具' : '提交工具' }}
        </button>
      </span>
    </div>
  </section>
  <SuccessFeedback v-model="feedback" />
  <!-- 普通读失败已由余额占位和刷新积分承接。写操作的失败或到账回执不能丢。 -->
  <p class="balance-issue" role="alert" v-if="status && (points || receipt)">
    <span v-if="receipt" class="receipt">{{ receipt }}。</span>
    {{ status }}
  </p>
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
          :aria-invalid="codeError ? true : undefined"
          :aria-errormessage="codeError ? 'redeem-error' : undefined"
          validation-hint="仅支持英文字母、数字和连字符"
          placeholder="输入或粘贴兑换码"
          autocomplete="off"
          :disabled="busy"
          v-model.trim="code"
        />
        <p id="redeem-error" class="input-problem" role="alert" v-if="codeError">{{ codeError }}</p>
      </div>
      <ActionGroup class="buttonrow">
        <button type="button" :disabled="busy" @click="redeemDialog?.close()">取消</button>
        <ActionButton class="primary" busy-text="兑换中" :busy="busy">兑换积分</ActionButton>
      </ActionGroup>
    </form>
  </dialog>
</template>

<style scoped>
.balance-issue {
  margin: 10px 0;
  padding: 10px 14px;
  color: var(--ink);
  background: var(--weak);
  border-inline-start: 3px solid var(--accent);
  border-radius: 6px;
  font-size: 14px;
}
.receipt {
  color: var(--ink);
  font-weight: 600;
}
.redeem-body {
  padding: 4px var(--form-pad) 20px;
  overflow-y: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}
</style>
