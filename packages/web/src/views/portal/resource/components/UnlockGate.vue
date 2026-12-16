<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useUnlockBalance } from '../composables/useUnlockBalance'
import { useSiteStore } from '@/stores/site'
const site = useSiteStore()
const props = defineProps<{
  insufficient?: boolean
  signedIn: boolean
  cost: number
  changed: boolean
  busy: boolean
}>()
const emit = defineEmits<{ login: []; points: []; unlock: [] }>()
const confirm = ref<HTMLDialogElement>()
const { balance, failure, attempt, needsPoints } = useUnlockBalance(props)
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
    <p class="error" v-if="needsPoints">
      {{ site.config?.site.insufficientPointsText || '积分不足，赚取积分后可返回此页确认。' }}
    </p>
    <div class="resource-actions">
      <button v-if="!signedIn" class="primary" @click="emit('login')">
        <AppIcon name="user" :size="18" />
        登录后查看链接
      </button>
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
