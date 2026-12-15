<script setup lang="ts">
import { watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { useSiteStore } from '@/stores/site'
import PortalHeader from './PortalHeader.vue'
import PortalFooter from './PortalFooter.vue'
import PortalNav from './PortalNav.vue'

const route = useRoute()
const site = useSiteStore()
watchEffect(() => {
  document.body.classList.toggle('landing', route.name === 'home')
  document.title = (site.config?.site.siteName || '盘觅') + ' PanMi · 云端资料搜索'
})
</script>

<template>
  <PortalHeader />
  <main id="main">
    <slot />
    <div v-if="site.failed" role="status" class="retry">
      站点配置暂不可用
      <button class="link" @click="site.load">重试</button>
    </div>
  </main>
  <PortalFooter />
  <PortalNav mobile />
</template>

<style src="./portal.css"></style>
