<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { ref } from 'vue'
import AboutDialog from '@/modules/site/AboutDialog.vue'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
import { errorMessage } from '@/api/http'
import { useConfirm } from '@/components/useConfirm'
const ask = useConfirm()
const site = useSiteStore()
const session = useSessionStore()
const leaving = ref(false)
const failure = ref('')
async function logout() {
  if (!(await ask('确定退出当前账号吗？再次登录后仍可查看积分和记录。', '确认退出'))) return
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
    <p class="profile-note">头像和昵称可在小程序「我的」中修改</p>
    <AboutDialog />
    <details>
      <summary>
        免责声明
        <AppIcon name="down" :size="16" />
      </summary>
      <p>{{ site.config?.site.disclaimer || '信息来自公开渠道，本站不存储文件，不保证链接有效性' }}</p>
    </details>
    <a v-if="site.feedback" :href="site.feedback" target="_blank" rel="noopener noreferrer">意见反馈</a>
    <button :disabled="leaving" @click="logout">
      退出登录
      <AppIcon name="signout" :size="18" />
    </button>
    <p v-if="failure" role="alert">{{ failure }}</p>
  </section>
</template>
