<script setup lang="ts">
import { usePhone } from '@/components/usePhone'
import AppIcon from '@/components/AppIcon.vue'
import { ref } from 'vue'
import AboutDialog from '@/modules/site/AboutDialog.vue'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
import { errorMessage } from '@/api/http'
import { useConfirm } from '@/components/useConfirm'
const phone = usePhone()
const ask = useConfirm()
const site = useSiteStore()
const session = useSessionStore()
const leaving = ref(false)
const failure = ref('')
async function logout() {
  if (!(await ask('退出当前账号？', '确认退出'))) return
  failure.value = ''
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
    <div class="settings-links">
      <h2>帮助与反馈</h2>
      <RouterLink v-if="phone" to="/faq">
        <AppIcon name="list" :size="19" />
        常见问题
        <AppIcon name="down" class="forward" :size="16" />
      </RouterLink>
      <AboutDialog>
        <AppIcon name="info" :size="19" />
        关于我们
        <AppIcon name="down" class="forward" :size="16" />
      </AboutDialog>
      <details>
        <summary>
          <AppIcon name="shield" :size="19" />
          免责声明
          <AppIcon name="down" :size="16" />
        </summary>
        <p>{{ site.config?.site.disclaimer || '信息来自公开渠道，本站不存储文件，不保证链接有效性' }}</p>
      </details>
      <a v-if="site.feedback" :href="site.feedback" target="_blank" rel="noopener noreferrer">
        <AppIcon name="feedback" :size="19" />
        意见反馈
        <AppIcon name="jump" :size="16" />
      </a>
    </div>
    <div class="settings-account">
      <h2>账号管理</h2>
      <p>头像和昵称可在小程序「我的」中修改</p>
      <button class="sign-out" :disabled="leaving" @click="logout">
        <AppIcon name="signout" :size="17" />
        退出登录
      </button>
      <p v-if="failure" role="alert">{{ failure }}</p>
    </div>
  </section>
</template>
