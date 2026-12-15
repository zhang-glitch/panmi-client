<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'

const LoginDialog = defineAsyncComponent(() => import('@/modules/auth/LoginDialog.vue'))
const session = useSessionStore()
useSiteStore().load()
session.identify()
</script>

<template>
  <RouterView />
  <LoginDialog v-if="session.login" />
</template>
