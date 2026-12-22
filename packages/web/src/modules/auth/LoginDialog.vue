<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import { ElDialog } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import { useSessionStore } from '@/stores/session'
import { useLoginScene } from './useLoginScene'

const session = useSessionStore()
const { qr, error, retry, imageFailed } = useLoginScene()
</script>
<template>
  <ElDialog
    :model-value="true"
    title="微信扫码登录"
    width="min(390px,92%)"
    class="wechat-login"
    align-center
    @close="session.login = false"
  >
    <div class="login-code" role="status">
      <img v-if="qr" :src="qr" :aria-hidden="!!error" alt="登录二维码" @error="imageFailed" />
      <div v-if="error" class="login-retry">
        <strong>{{ error }}</strong>
        <button class="primary" @click="retry">
          {{ error === '二维码已过期' ? '刷新二维码' : '重新获取' }}
        </button>
      </div>
      <BrandLoading v-else-if="!qr">正在获取二维码…</BrandLoading>
    </div>
    <p class="login-hint">请用微信扫码，在小程序中确认登录</p>
  </ElDialog>
</template>
<style>
.wechat-login .el-dialog__header {
  text-align: center;
  padding: 5px 28px 20px;
}
.wechat-login .el-dialog__title {
  font-weight: 650;
}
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
