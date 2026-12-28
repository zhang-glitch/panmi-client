<script setup lang="ts">
import ActionButton from '@/components/ActionButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useUnlockBalance } from '../composables/useUnlockBalance'
import { useSiteStore } from '@/stores/site'
const site = useSiteStore()
const props = defineProps<{
  insufficient?: boolean
  signedIn: boolean
  summaryBalance?: number
  cost: number
  changed: boolean
  busy: boolean
}>()
const emit = defineEmits<{ login: []; points: []; unlock: [] }>()
const { balance, failure, attempt, needsPoints } = useUnlockBalance(props)
</script>
<template>
  <div class="access gate">
    <h3>查看分享链接</h3>
    <p v-if="changed" role="status">所需积分已变化，请核对后再解锁。</p>
    <p id="unlock-terms">
      <template v-if="cost === 0">本次解锁不扣积分，可在个人中心复看。</template>
      <template v-else>
        <span v-if="balance !== undefined && !insufficient">
          <button
            v-if="!needsPoints"
            type="button"
            class="link balance-link"
            aria-label="查看积分"
            @click="emit('points')"
          >
            当前 {{ balance }} 积分
          </button>
          <template v-else>当前 {{ balance }} 积分</template>
          ，
        </span>
        <span>本次解锁需 {{ cost }} 积分，</span>
        <span>解锁后可免费复看。</span>
      </template>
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
        <ActionButton
          class="primary"
          aria-describedby="unlock-terms"
          :busy="busy"
          :disabled="cost > 0 && balance === undefined"
          busy-text="解锁中"
          @click="emit('unlock')"
        >
          {{ cost ? `解锁 · ${cost} 积分` : '免费解锁' }}
        </ActionButton>
      </template>
    </div>
  </div>
</template>
