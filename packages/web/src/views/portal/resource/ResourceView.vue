<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
import { formatDate, formatBytes } from '@/utils/format'
import AppIcon from '@/components/AppIcon.vue'
import ResourceAccess from './components/ResourceAccess.vue'
import UnlockGate from './components/UnlockGate.vue'
import { useResourceAccess } from './composables/useResourceAccess'

const props = defineProps<{ id: string }>()
const router = useRouter()
const session = useSessionStore()
const site = useSiteStore()
const { item, preview, link, busy, changed, insufficient, error, refresh, unlock } = useResourceAccess(
  () => props.id,
)

const fromAccount = history.state?.back?.startsWith('/points')
function back() {
  if (fromAccount || history.state?.back?.startsWith('/search')) router.back()
  else router.push('/')
}
</script>
<template>
  <div class="resource-wrap">
    <button class="return" @click="back">
      <AppIcon name="back" />
      {{ fromAccount ? '返回已解锁资源' : '返回搜索' }}
    </button>
    <section class="resource-card">
      <template v-if="preview">
        <div class="resource-heading">
          <h1>{{ preview.title }}</h1>
          <span v-if="item?.isUnlocked" class="status">已解锁</span>
        </div>
        <div class="resource-meta">
          <span>
            <AppIcon name="source" :size="18" />
            {{ preview.source }}
          </span>
          <time v-if="preview.publishedAt">
            <AppIcon name="calendar" :size="18" />
            {{ formatDate(preview.publishedAt) }}
          </time>
          <span v-if="preview.sizeBytes != null">
            <AppIcon name="size" :size="18" />
            {{ formatBytes(preview.sizeBytes) }}
          </span>
        </div>
        <div class="provider">
          网盘服务
          <span class="provider-name">
            <AppIcon name="cloud" :size="18" />
            {{ site.driveLabel(preview.type) }}
          </span>
        </div>
        <ResourceAccess
          v-if="item && link && session.user"
          :resource-id="id"
          :drive-type="preview.type"
          :drive="site.driveLabel(preview.type)"
          :title="preview.title"
          :link="link"
          :status="item.reportStatus"
          @refresh="refresh"
        />
        <UnlockGate
          v-else-if="item && !item.isUnlocked"
          :signed-in="!!session.user"
          :cost="item.cost"
          :changed="changed"
          :insufficient
          :busy="busy"
          @login="session.login = true"
          @points="router.push('/points')"
          @unlock="unlock"
        />
        <p v-else-if="!error"><BrandLoading compact /></p>
      </template>
      <p v-else-if="!error"><BrandLoading /></p>
      <p v-if="error" role="alert">
        {{ error }}
        <button class="link" @click="refresh">刷新详情</button>
      </p>
    </section>
    <section v-if="preview" class="resource-note">
      <h2>
        <AppIcon name="info" :size="19" />
        说明
      </h2>
      <p>在「个人中心」的「已解锁资源」中可以再次打开或复制链接，无需重复扣分。</p>
      <p>如链接失效、提取码错误或内容不符，可在解锁后提交举报。处理结果会发送到页顶消息。</p>
    </section>
  </div>
</template>

<style src="./resource.css"></style>
