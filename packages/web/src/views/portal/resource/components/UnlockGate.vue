<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import { useConfirm } from '@/components/useConfirm'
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
const ask = useConfirm()
const { balance, failure, attempt, needsPoints } = useUnlockBalance(props)
async function accept() {
  const cost = props.cost
  if (await ask(`确认使用 ${cost} 积分查看分享链接？`, '确认解锁')) {
    if (props.cost === cost && props.signedIn && !props.busy) emit('unlock')
  }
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
        <button class="primary" :disabled="busy || balance === undefined" @click="accept">
          <BrandLoading compact v-if="busy" />
          <template v-else>解锁链接</template>
        </button>
        <button class="quiet" @click="emit('points')">查看积分</button>
      </template>
    </div>
  </div>
</template>
