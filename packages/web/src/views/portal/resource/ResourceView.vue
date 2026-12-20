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
const { item, link, busy, changed, insufficient, error, refresh, unlock } = useResourceAccess(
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
      <template v-if="item">
        <div class="resource-heading">
          <h1>{{ item.title }}</h1>
          <span v-if="item.isUnlocked" class="status">已解锁</span>
        </div>
        <div class="resource-meta">
          <span>
            <AppIcon name="source" :size="18" />
            {{ item.source }}
          </span>
          <time v-if="item.publishedAt">
            <AppIcon name="calendar" :size="18" />
            {{ formatDate(item.publishedAt) }}
          </time>
          <span v-if="item.sizeBytes != null">
            <AppIcon name="size" :size="18" />
            {{ formatBytes(item.sizeBytes) }}
          </span>
        </div>
        <div class="provider">
          网盘服务
          <span class="provider-name">
            <AppIcon name="cloud" :size="18" />
            {{ site.driveLabel(item.type) }}
          </span>
        </div>
        <ResourceAccess
          v-if="link && session.user"
          :resource-id="id"
          :link="link"
          :status="item.reportStatus"
          @refresh="refresh"
        />
        <UnlockGate
          v-else-if="!item.isUnlocked"
          :signed-in="!!session.user"
          :cost="item.cost"
          :changed="changed"
          :insufficient
          :busy="busy"
          @login="session.login = true"
          @points="router.push('/points')"
          @unlock="unlock"
        />
      </template>
      <p v-else-if="!error"><BrandLoading /></p>
      <p v-if="error" role="alert">
        {{ error }}
        <button class="link" @click="refresh">刷新详情</button>
      </p>
    </section>
    <section v-if="item" class="resource-note">
      <h2>
        <AppIcon name="info" :size="19" />
        说明
      </h2>
      <p>在「个人中心」的「已解锁资源」中可以再次查看链接，无需重复扣分。</p>
      <p>如链接失效、提取码错误或内容不符，可在解锁后提交举报。处理结果会发送到页顶消息。</p>
    </section>
  </div>
</template>

<style src="./resource.css"></style>
