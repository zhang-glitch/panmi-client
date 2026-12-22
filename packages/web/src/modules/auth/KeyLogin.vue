<script setup lang="ts">
import { onScopeDispose, ref } from 'vue'
import { ApiError } from '@panmi/shared'
import ActionButton from '@/components/ActionButton.vue'
import { withCancellation } from '@/api/cancellation'
import { loginWithKey } from '@/api/auth'
import { errorMessage } from '@/api/http'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
const session = useSessionStore()
const site = useSiteStore()
const busy = defineModel<boolean>('busy', { required: true })
const code = ref('')
const error = ref('')
const field = ref<HTMLInputElement>()
const controller = new AbortController()
onScopeDispose(() => controller.abort())
function input(event: Event) {
  const el = event.target as HTMLInputElement
  const value = el.value.replace(/[\s-]/g, '').toUpperCase()
  if (el.value !== value) el.value = value
  code.value = value
  error.value = ''
}
async function submit() {
  if (busy.value) return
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
    await withCancellation([controller.signal], 8000, (signal) => session.identify(signal))
    if (controller.signal.aborted) return
    if (session.user) session.login = false
    else if (!error.value) error.value = '未能确认登录状态，请刷新页面或获取新密钥'
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <form class="key-login" @submit.prevent="submit">
    <p class="key-guide">
      打开「{{ site.config?.site.siteName || '盘觅' }}」微信小程序
      <br />
      进入「我的」→「动态密钥」
    </p>
    <input
      ref="field"
      aria-label="动态密钥"
      :aria-invalid="!!error"
      aria-describedby="key-help"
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
    <p id="key-help" :class="{ problem: error }" role="status">
      {{ error || '密钥 60 秒内有效，只能使用一次' }}
    </p>
    <ActionButton class="primary" :busy="busy" :disabled="busy || !code">登录</ActionButton>
    <small>请勿将密钥透露给他人。管理员请扫码登录。</small>
  </form>
</template>
<style scoped>
.key-login {
  color: var(--secondary);
  line-height: 1.65;
  font-size: 14px;
}
.key-guide {
  text-align: center;
  overflow-wrap: anywhere;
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
  margin: 16px 0 6px;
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
#key-help,
small {
  font-size: 13px;
  color: var(--muted);
}
#key-help.problem {
  color: var(--error);
}
.primary {
  width: 100%;
  margin: 18px 0 12px;
  min-height: 46px;
  font-size: 16px;
}
small {
  display: block;
  text-align: center;
  font-size: 12px;
}
</style>
