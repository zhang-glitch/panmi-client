<script setup lang="ts">
import { useFormViewport } from './components/formViewport'
import BrandLoading from './components/BrandLoading.vue'
import AppIcon from './components/AppIcon.vue'
import BackToTop from './components/BackToTop.vue'
import { useSessionLifecycle } from '@/modules/auth/useSessionLifecycle'
import { defineAsyncComponent, useTemplateRef, watch } from 'vue'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'

useFormViewport()
const session = useSessionStore()
// 构建时静态消除模拟登录模块，避免生成模拟接口和账号清单。
const LoginDialog = defineAsyncComponent(() =>
  import.meta.env.DEV && session.localLogin
    ? import('@/modules/auth/DevLogin.vue')
    : import('@/modules/auth/LoginDialog.vue'),
)
useSiteStore().load()
const { generation, verify } = useSessionLifecycle()
// 复核暂停时，已有原生弹窗会让页面其余区域不可点击。将恢复操作放入新的顶层弹窗，保留原表单。
const recovery = useTemplateRef<HTMLDialogElement>('recovery')
watch(recovery, (dialog) => dialog?.showModal(), { flush: 'post' })
</script>

<template>
  <div
    v-if="session.user && (session.identifying || session.retryPaused)"
    class="session-check"
    role="status"
  >
    <dialog
      v-if="session.retryPaused"
      ref="recovery"
      class="session-paused"
      aria-labelledby="session-title"
      aria-describedby="session-help"
      @cancel.prevent
    >
      <span class="session-symbol"><AppIcon name="lock" :size="22" /></span>
      <strong id="session-title">确认登录状态</strong>
      <p id="session-help">
        <template v-if="session.pauseReason === 'unavailable'">
          暂时无法连接服务，请勿刷新页面。
          <br />
          网络恢复后，请用原账号确认。
        </template>
        <template v-else>
          请求仍然频繁，已暂停自动确认。
          <br />
          重新确认后可以继续之前的操作。
        </template>
      </p>
      <button class="primary" @click="verify">重新确认身份</button>
    </dialog>
    <BrandLoading v-else-if="session.retryIn">
      请求频繁，{{ session.retryIn }} 秒后自动复核登录状态
    </BrandLoading>
    <BrandLoading v-else>正在确认登录状态…</BrandLoading>
  </div>
  <div v-else-if="session.retryIn && !session.login" class="session-retry" role="status">
    请求频繁，{{ session.retryIn }} 秒后自动确认登录状态
  </div>
  <div v-else-if="session.retryPaused && !session.login" class="session-retry" role="status">
    身份确认已暂停
    <button class="link" @click="session.identify()">重新确认</button>
  </div>
  <RouterView :key="generation" />
  <BackToTop v-if="$route.name !== 'search' && $route.name !== 'admin-sources'" />
  <LoginDialog
    v-if="session.login"
    :admin="!session.localLogin && $route.matched.some((record) => record.name === 'admin')"
  />
</template>

<style>
.session-paused {
  width: min(360px, 90vw);
  margin: auto;
  background: var(--surface);
  color: var(--ink);
  border: var(--edge);
  border-radius: 20px;
  box-shadow: 0 12px 48px #071c3c22;
  pointer-events: auto;
  text-align: center;
  padding: 28px 20px 20px;
}
.session-paused strong {
  font-size: 19px;
}
.session-symbol {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin: 0 auto 14px;
  border-radius: 14px;
  background: var(--tint);
  color: var(--accent);
}
.session-paused p {
  color: var(--secondary);
  font-size: 14px;
  line-height: 1.7;
  margin: 12px 0 20px;
}
.session-paused button {
  width: 100%;
}
.session-paused::backdrop {
  background: var(--bg);
}
.session-paused button,
.session-retry button {
  pointer-events: auto;
  min-height: 40px;
}
.session-retry {
  position: fixed;
  z-index: 1100;
  top: max(12px, env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: 92vw;
  padding: 10px 16px;
  border-radius: 14px;
  background: var(--surface);
  color: var(--ink);
  border: var(--edge);
  box-shadow: 0 5px 24px #16356018;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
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
