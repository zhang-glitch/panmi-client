<script setup lang="ts">
import { useSessionStore } from '@/stores/session'
import AppIcon from '@/components/AppIcon.vue'
import ProfileLandscape from './ProfileLandscape.vue'
const session = useSessionStore()
</script>
<template>
  <div v-if="session.user" class="account-identity">
    <ProfileLandscape />
    <img v-if="session.user.avatar" :src="session.user.avatar" alt="" width="52" height="52" />
    <span v-else class="account-placeholder" aria-hidden="true">
      <AppIcon name="user" :size="26" />
    </span>
    <div>
      <strong :title="session.user.nickname">{{ session.user.nickname || '盘觅用户' }}</strong>
      <slot />
    </div>
  </div>
</template>
