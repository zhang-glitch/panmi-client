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
    align-center
    @close="session.login = false"
  >
    <div class="centered">
      <template v-if="error">
        {{ error }}
        <button class="link" @click="retry">重新获取</button>
      </template>
      <template v-else-if="qr">
        <img :src="qr" width="210" alt="登录二维码" @error="imageFailed" />
        <p>请用微信扫码，在小程序中确认登录</p>
      </template>
      <p v-else><BrandLoading>正在获取二维码…</BrandLoading></p>
    </div>
  </ElDialog>
</template>
