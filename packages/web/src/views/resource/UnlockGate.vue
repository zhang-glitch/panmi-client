<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { ApiError } from '@panmi/shared'
import { useSessionStore } from '@/stores/session'
import { getBalance } from '@/api/points'
import { errorMessage } from '@/api/http'

const props = defineProps<{
  insufficient?: boolean
  signedIn: boolean
  cost: number
  changed: boolean
  busy: boolean
}>()
const emit = defineEmits<{ login: []; points: []; unlock: [] }>()
const confirm = ref<HTMLDialogElement>()
const session = useSessionStore()
const balance = ref<number>()
const failure = ref('')
const attempt = ref(0)
const needsPoints = computed(
  () => props.insufficient || (balance.value !== undefined && balance.value < props.cost),
)

// 余额仅供确认前提示。实际扣减和报价校验由服务端完成。
watch(
  [() => props.signedIn, attempt],
  async ([signedIn], _, cleanup) => {
    balance.value = undefined
    failure.value = ''
    if (!signedIn) return
    const controller = new AbortController()
    cleanup(() => controller.abort())
    try {
      const result = await getBalance(controller.signal)
      if (!controller.signal.aborted) balance.value = result.balance
    } catch (e) {
      if (controller.signal.aborted) return
      if (e instanceof ApiError && e.status === 401) session.requireLogin()
      else failure.value = errorMessage(e)
    }
  },
  { immediate: true },
)
function accept() {
  confirm.value?.close()
  emit('unlock')
}
</script>
<template>
  <div class="access gate">
    <h3>查看分享链接</h3>
    <p v-if="changed" role="status">报价已变化，请重新确认。</p>
    <p>
      <template v-if="balance !== undefined && !insufficient">当前 {{ balance }} 积分，</template>
      本次解锁需 {{ cost }} 积分，解锁后可免费复看。
    </p>
    <p class="error" v-if="needsPoints">积分不足，赚取积分后可返回此页确认。</p>
    <div class="resource-actions">
      <button v-if="!signedIn" class="primary" @click="emit('login')">登录后查看</button>
      <button v-else-if="needsPoints" class="primary" @click="emit('points')">去赚积分</button>
      <template v-else-if="failure">
        <p role="alert">{{ failure }}</p>
        <button class="quiet" @click="attempt++">刷新余额</button>
      </template>
      <template v-else>
        <button class="primary" :disabled="busy || balance === undefined" @click="confirm?.showModal()">
          解锁链接
        </button>
        <button class="quiet" @click="emit('points')">查看积分</button>
      </template>
    </div>
  </div>
  <dialog ref="confirm">
    <h2>确认解锁</h2>
    <p>确认使用 {{ cost }} 积分查看分享链接？</p>
    <div class="buttonrow">
      <button class="quiet" @click="confirm?.close()">取消</button>
      <button class="primary" :disabled="busy" @click="accept">确认解锁</button>
    </div>
  </dialog>
</template>
