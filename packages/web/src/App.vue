<script setup lang="ts">
import BrandLoading from './components/BrandLoading.vue'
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
  <div v-if="session.user && session.identifying" class="session-check">
    <BrandLoading>正在确认登录状态…</BrandLoading>
  </div>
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
.session-check {
  display: none;
}
html[data-checking-session] body .session-check,
html[data-checking-session] body .session-check * {
  visibility: visible !important;
}
html[data-checking-session] .session-check {
  display: grid;
  position: fixed;
  inset: 0;
  place-items: center;
  pointer-events: none;
}
</style>
