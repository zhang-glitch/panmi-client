<script setup lang="ts">
import { watchEffect, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { useSiteStore } from '@/stores/site'
import PortalHeader from './components/PortalHeader.vue'
import PortalFooter from './components/PortalFooter.vue'
import PortalNav from './components/PortalNav.vue'

const route = useRoute()
const site = useSiteStore()
watchEffect(() => {
  document.body.classList.toggle('landing', route.name === 'home')
  document.title = (site.config?.site.siteName || '盘觅') + ' PanMi · 云端资料搜索'
})
onUnmounted(() => document.body.classList.remove('landing'))
</script>

<template>
  <PortalHeader />
  <main id="main">
    <!-- 缓存只属于门户，切出门户布局时一并销毁。 -->
    <RouterView v-slot="{ Component, route }">
      <KeepAlive include="HomeView,SearchView">
        <component :is="Component" :key="route.path" />
      </KeepAlive>
    </RouterView>
    <div v-if="site.failed" role="status" class="retry">
      站点配置暂不可用
      <button class="link" @click="site.load">重试</button>
    </div>
  </main>
  <PortalFooter />
  <PortalNav mobile />
</template>

<style src="./portal.css"></style>
