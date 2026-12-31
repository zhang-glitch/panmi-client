<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import { useLoginScene } from './useLoginScene'
const { qr, error, retry, paused, confirming, confirmAgain, imageFailed, stopPolling } = useLoginScene()
defineExpose({ stop: stopPolling })
</script>
<template>
  <div class="login-code" role="status">
    <BrandLoading v-if="confirming">正在确认登录状态…</BrandLoading>
    <div v-else-if="confirmAgain" class="login-retry">
      <strong>登录状态待确认</strong>
      <button class="primary" @click="confirmAgain()">重新确认登录</button>
    </div>
    <img v-else-if="qr" :src="qr" :aria-hidden="!!error" alt="登录二维码" @error="imageFailed" />
    <div v-if="error" class="login-retry">
      <strong>{{ error }}</strong>
      <button class="primary" @click="retry">
        {{ error === '二维码已过期' ? '刷新二维码' : '重新获取' }}
      </button>
    </div>
    <BrandLoading v-else-if="!qr && !confirming && !confirmAgain">正在获取二维码…</BrandLoading>
  </div>
  <p v-if="confirmAgain || confirming" class="login-hint" role="status">
    无需再次扫码，确认后即可继续。
  </p>
  <p v-else-if="!error" class="login-hint" role="status">
    {{ paused ? '扫码后请稍候，将自动继续查询登录状态' : '请用微信扫码，在小程序中确认登录' }}
  </p>
</template>
<style>
.login-code {
  position: relative;
  display: grid;
  place-items: center;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  --secondary: #445e76;
  width: min(236px, 100%, 56dvh);
  aspect-ratio: 1;
  margin: auto;
  border: var(--edge);
  padding: 10px;
  border-radius: 16px;
  overflow: hidden;
  background: white;
  color: #24425b;
}
.login-code img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.login-retry {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 12px;
  padding: 12px;
  background: rgb(255 255 255 / 91%);
  text-align: center;
  overflow-wrap: anywhere;
}
.login-hint {
  text-align: center;
  margin: 16px 0 6px;
  color: var(--secondary);
  line-height: 1.6;
}
</style>
