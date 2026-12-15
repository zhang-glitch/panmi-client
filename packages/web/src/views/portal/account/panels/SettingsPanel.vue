<script setup lang="ts">
import { ref } from 'vue'
import AboutDialog from '@/modules/site/AboutDialog.vue'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
import { errorMessage } from '@/api/http'
const site = useSiteStore()
const session = useSessionStore()
const leaving = ref(false)
const failure = ref('')
async function logout() {
  leaving.value = true
  try {
    await session.signOut()
  } catch (e) {
    failure.value = errorMessage(e)
  } finally {
    leaving.value = false
  }
}
</script>
<template>
  <section class="account-settings">
    <AboutDialog />
    <details>
      <summary>免责声明</summary>
      <p>{{ site.config?.site.disclaimer || '信息来自公开渠道，本站不存储文件，不保证链接有效性' }}</p>
    </details>
    <a v-if="site.feedback" :href="site.feedback" target="_blank" rel="noopener noreferrer">意见反馈</a>
    <button :disabled="leaving" @click="logout">退出登录</button>
    <p v-if="failure" role="alert">{{ failure }}</p>
  </section>
</template>
