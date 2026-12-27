<script setup lang="ts">
import { watchEffect, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { useSiteStore } from '@/stores/site'
import PortalHeader from './components/PortalHeader.vue'
import QrRail from './components/QrRail.vue'
import QrSheet from './components/QrSheet.vue'
import { useQrLayout } from './composables/useQrLayout'
import PortalFooter from './components/PortalFooter.vue'
import PortalNav from './components/PortalNav.vue'

const route = useRoute()
const site = useSiteStore()
const { desktop, mobile } = useQrLayout(site)
watchEffect(() => {
  document.body.classList.toggle('landing', route.name === 'home')
  document.title =
    (site.config?.site.siteName || '盘觅') +
    (route.name === 'faq' ? ' · 全部问答' : ' PanMi · 云端资料搜索')
})
onUnmounted(() => document.body.classList.remove('landing'))
</script>

<template>
  <PortalHeader />
  <main id="main" :class="{ 'with-codes': desktop }">
    <!-- 缓存只属于门户，切出门户布局时一并销毁。 -->
    <RouterView v-slot="{ Component, route }">
      <KeepAlive include="HomeView,SearchView,ToolsView,GithubView">
        <component :is="Component" :key="route.path" />
      </KeepAlive>
    </RouterView>
    <div v-if="site.failed" role="status" class="retry retry-note">
      <span>站点配置暂不可用</span>
      <button class="quiet" @click="site.load">
        <AppIcon name="retry" :size="16" />
        重试
      </button>
    </div>
  </main>
  <PortalFooter><QrSheet v-if="mobile" :key="route.fullPath" :codes="site.codes" /></PortalFooter>
  <QrRail v-if="desktop" :key="route.fullPath" :codes="site.codes" />
  <PortalNav mobile />
</template>

<style src="./portal.css"></style>
