<script setup lang="ts">
import { useSessionLifecycle } from '@/modules/auth/useSessionLifecycle'
import { defineAsyncComponent } from 'vue'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'

const LoginDialog = defineAsyncComponent(() => import('@/modules/auth/LoginDialog.vue'))
const session = useSessionStore()
useSiteStore().load()
const generation = useSessionLifecycle()
</script>

<template>
  <RouterView :key="generation" />
  <LoginDialog v-if="session.login" />
</template>

<style>
html[data-checking-session] body,
html[data-checking-session] body * {
  visibility: hidden !important;
}
</style>
