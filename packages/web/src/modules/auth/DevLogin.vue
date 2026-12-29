<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import { ref } from 'vue'
import { ElDialog } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import accounts from '../../../../dev-accounts.json'
import { request, errorMessage } from '@/api/http'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()
const pending = ref('')
const error = ref('')
async function select(account: string) {
  if (pending.value) return
  pending.value = account
  error.value = ''
  try {
    await request('/dev/login', { method: 'POST', body: { account } })
    session.user = undefined
    // Cookie 由服务端写入。重新核对身份，让现有生命周期清理旧账号的请求和页面。
    await session.identify()
    if (session.user) session.login = false
    else error.value = account === 'banned' ? '已封禁用户无法登录' : '无法恢复会话，请重新选择'
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    pending.value = ''
  }
}
</script>
<template>
  <ElDialog
    :lock-scroll="false"
    :model-value="true"
    title="本地模拟登录"
    width="min(380px,92%)"
    align-center
    :show-close="!pending || !!session.retryIn"
    :close-on-click-modal="!pending || !!session.retryIn"
    :close-on-press-escape="!pending || !!session.retryIn"
    @closed="session.login = false"
  >
    <p v-if="session.user">当前身份 · {{ session.user.nickname }}</p>
    <p v-if="session.retryIn" role="status">请求频繁，{{ session.retryIn }} 秒后自动确认登录状态</p>
    <div class="identities">
      <button
        v-for="item in accounts"
        :key="item.account"
        :disabled="!!pending"
        @click="select(item.account)"
      >
        {{ item.label }}
        <small>
          <BrandLoading compact v-if="pending === item.account">登录中…</BrandLoading>
          <template v-else>{{ item.account }}</template>
        </small>
      </button>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
  </ElDialog>
</template>
<style scoped>
.identities {
  display: grid;
  gap: 8px;
  margin: 12px 0;
}
.identities button {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: var(--bg);
  color: var(--ink);
  border: var(--edge);
  padding: 12px 14px;
  border-radius: 12px;
}
small {
  color: var(--muted);
}
[role='alert'] {
  color: var(--error);
}
</style>
