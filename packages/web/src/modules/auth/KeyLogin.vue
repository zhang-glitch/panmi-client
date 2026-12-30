<script setup lang="ts">
import { onScopeDispose, ref } from 'vue'
import { ApiError } from '@panmi/shared'
import ActionButton from '@/components/ActionButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import { withCancellation } from '@/api/cancellation'
import { loginWithKey } from '@/api/auth'
import { errorMessage } from '@/api/http'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
const session = useSessionStore()
const site = useSiteStore()
const busy = defineModel<boolean>('busy', { required: true })
const confirming = ref(false)
const paused = ref(false)
const code = ref('')
const error = ref('')
const field = ref<HTMLInputElement>()
const controller = new AbortController()
function stop() {
  controller.abort()
}
defineExpose({ stop })
onScopeDispose(stop)
function input(event: Event) {
  const el = event.target as HTMLInputElement
  const value = el.value.replace(/[\s-]/g, '').toUpperCase()
  if (el.value !== value) el.value = value
  code.value = value
  error.value = ''
}
async function confirmIdentity() {
  confirming.value = true
  await session.identify(controller.signal)
  if (controller.signal.aborted) return
  confirming.value = false
  paused.value = session.retryPaused
  if (paused.value) return
  if (session.user) session.login = false
  else if (!error.value) error.value = '未能确认登录状态，请刷新页面或获取新密钥'
}
async function submit() {
  if (busy.value || confirming.value) return
  if (!/^[A-Z0-9]{6}$/.test(code.value)) {
    error.value = '请输入 6 位字母或数字'
    field.value?.focus()
    return
  }
  busy.value = true
  error.value = ''
  try {
    field.value?.blur()
    try {
      await withCancellation([controller.signal], 15000, (signal) => loginWithKey(code.value, signal))
    } catch (e) {
      if (controller.signal.aborted) return
      if (e instanceof ApiError && e.status < 500) {
        error.value = errorMessage(e)
        if (e.status === 401) code.value = ''
        return
      }
      // 网络中断时凭证可能已写入，先查身份，不重复兑换。
      error.value = errorMessage(e)
    }
    code.value = ''
  } finally {
    busy.value = false
  }
  await confirmIdentity()
}
</script>
<template>
  <div v-if="confirming || paused" class="key-confirm">
    <AppIcon name="lock" :size="26" />
    <p v-if="confirming">正在确认登录状态，无需再次输入密钥。</p>
    <p v-else>自动确认已暂停，稍后可以直接重试。</p>
    <button v-if="!confirming" class="primary" @click="confirmIdentity">重新确认登录</button>
    <button class="quiet" @click="session.login = false">{{ confirming ? '取消等待' : '关闭' }}</button>
  </div>
  <form v-else class="key-login" @submit.prevent="submit">
    <div id="key-guide" class="key-guide">
      <p>「{{ site.config?.site.siteName || '盘觅' }}」小程序 → 我的 → 动态密钥</p>
      <p>60 秒内有效，仅可使用一次，请勿转发</p>
    </div>
    <input
      ref="field"
      aria-label="动态密钥"
      :aria-invalid="!!error"
      :aria-describedby="error ? 'key-guide key-help' : 'key-guide'"
      :value="code"
      @input="input"
      type="text"
      autocomplete="one-time-code"
      autocapitalize="characters"
      autocorrect="off"
      :spellcheck="false"
      maxlength="20"
      enterkeyhint="go"
      placeholder="输入 6 位动态密钥"
      :readonly="busy"
    />
    <p id="key-help" role="alert" v-if="error">{{ error }}</p>
    <ActionButton class="primary" :busy="busy" :disabled="busy || !code">登录</ActionButton>
  </form>
</template>
<style scoped>
.key-confirm {
  display: grid;
  justify-items: center;
  gap: var(--action-gap);
  text-align: center;
  color: var(--secondary);
  font-size: 14px;
  line-height: 1.6;
}
.key-confirm svg {
  color: var(--accent);
}
.key-confirm button {
  min-height: 44px;
  width: 100%;
  margin: 0;
}
.key-login {
  color: var(--secondary);
  line-height: 1.65;
  font-size: 14px;
}
.key-guide {
  text-align: center;
  overflow-wrap: anywhere;
}
@media (min-width: 721px) {
  .key-guide {
    text-wrap: balance;
  }
}
p {
  margin: 0;
}
input {
  display: block;
  width: 100%;
  height: 56px;
  background: var(--bg);
  border: var(--edge);
  border-radius: 14px;
  color: var(--ink);
  font: 600 23px/1.3 monospace;
  letter-spacing: 0.36em;
  text-align: center;
  padding: 0 0 0 0.36em;
  margin: 18px 0 0;
}
input:placeholder-shown {
  font: inherit;
  font-size: 16px;
  letter-spacing: normal;
  padding: 0;
}
input:focus {
  border-color: var(--accent);
  background: var(--surface);
}
input[aria-invalid='true'] {
  border-color: var(--error);
}
.key-guide p + p {
  color: var(--muted);
  font-size: 13px;
  margin-top: 4px;
}
#key-help {
  color: var(--error);
  font-size: 13px;
  margin-top: 6px;
}
.key-confirm button,
.key-login .primary {
  width: 100%;
  font-size: var(--action-font-size);
}
.key-login .primary {
  margin-top: 16px;
}
</style>
