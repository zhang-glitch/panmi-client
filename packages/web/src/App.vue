<script setup lang="ts">
import BackToTop from './components/BackToTop.vue'
import { useSessionLifecycle } from '@/modules/auth/useSessionLifecycle'
import { defineAsyncComponent } from 'vue'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()
// 构建时静态消除模拟登录模块，避免生成模拟接口和账号清单。
const LoginDialog = defineAsyncComponent(() =>
  import.meta.env.DEV && session.localLogin
    ? import('@/modules/auth/DevLogin.vue')
    : import('@/modules/auth/LoginDialog.vue'),
)
useSiteStore().load()
const generation = useSessionLifecycle()
</script>

<template>
  <RouterView :key="generation" />
  <BackToTop v-if="$route.name !== 'search'" />
  <LoginDialog
    v-if="session.login"
    :admin="!session.localLogin && $route.matched.some((record) => record.name === 'admin')"
  />
</template>

<style>
html[data-checking-session] body,
html[data-checking-session] body * {
  visibility: hidden !important;
}
</style>
