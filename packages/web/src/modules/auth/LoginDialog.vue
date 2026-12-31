<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElDialog } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import { useSessionStore } from '@/stores/session'
import AppIcon from '@/components/AppIcon.vue'
import ScanLogin from './ScanLogin.vue'
import KeyLogin from './KeyLogin.vue'

const session = useSessionStore()
const props = defineProps<{ admin?: boolean }>()
const prefersKey = ref(window.matchMedia?.('(max-width: 720px)').matches ?? false)
const dynamic = computed(() => !props.admin && prefersKey.value)
const busy = ref(false)
const method = ref<InstanceType<typeof ScanLogin | typeof KeyLogin>>()
</script>
<template>
  <ElDialog
    :lock-scroll="false"
    :model-value="true"
    :title="dynamic ? '动态密钥登录' : '微信扫码登录'"
    width="min(396px,92%)"
    class="wechat-login"
    align-center
    :show-close="!busy"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    @close="method?.stop()"
    @closed="session.login = false"
  >
    <div v-if="!admin" class="login-methods" role="group" aria-label="登录方式">
      <button type="button" :disabled="busy" :aria-pressed="!dynamic" @click="prefersKey = false">
        <AppIcon name="scan" :size="17" />
        微信扫码
      </button>
      <button type="button" :disabled="busy" :aria-pressed="dynamic" @click="prefersKey = true">
        <AppIcon name="lock" :size="17" />
        动态密钥
      </button>
    </div>
    <p v-if="session.retryIn" class="login-wait" role="status">
      请求频繁，{{ session.retryIn }} 秒后自动确认登录状态
    </p>
    <KeyLogin ref="method" v-if="dynamic" v-model:busy="busy" />
    <ScanLogin ref="method" v-else />
  </ElDialog>
</template>
<style>
.wechat-login .login-wait {
  margin: 0 0 16px;
  padding: 10px;
  border-radius: 12px;
  text-align: center;
  background: var(--tint);
  color: var(--accent);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.wechat-login.el-dialog {
  padding: 22px 24px;
  max-height: 92dvh;
  overflow: auto;
}
.wechat-login .el-dialog__header {
  text-align: center;
  padding: 0 24px 18px;
}
.wechat-login .el-dialog__headerbtn {
  width: 44px;
  height: 44px;
  top: 8px;
  right: 6px;
}
.wechat-login .el-dialog__title {
  font-weight: 650;
}
.login-methods {
  display: flex;
  gap: var(--action-tight-gap);
  padding: 4px;
  background: var(--weak);
  border-radius: 14px;
  margin-bottom: 22px;
}
.login-methods button {
  flex: 1;
  min-height: 42px;
  gap: var(--action-icon-gap);
  border-radius: 11px;
  color: var(--secondary);
  font-size: var(--action-font-size);
}
.login-methods button[aria-pressed='true'] {
  background: var(--surface);
  color: var(--accent);
  font-weight: 600;
  box-shadow: 0 2px 6px #16356012;
}
@media (max-width: 400px) {
  .wechat-login.el-dialog {
    padding: 20px 16px;
  }
  .login-methods button {
    gap: var(--action-tight-gap);
  }
}
@media (max-width: 720px) {
  .el-overlay-dialog:has(.wechat-login) {
    align-items: end;
  }
  .el-dialog.wechat-login {
    margin: auto auto 0;
    --el-dialog-width: min(100%, 480px) !important;
    border-radius: 22px 22px 0 0;
    padding-bottom: calc(24px + env(safe-area-inset-bottom));
  }
  .wechat-login .login-methods button {
    min-height: 46px;
  }
  .wechat-login .login-methods {
    margin-bottom: 14px;
  }
  .wechat-login .el-dialog__header {
    text-align: left;
    padding-left: 0;
  }
}
</style>
