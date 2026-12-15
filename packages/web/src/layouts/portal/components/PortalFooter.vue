<script setup lang="ts">
import AboutDialog from '@/modules/site/AboutDialog.vue'
import { useSiteStore } from '@/stores/site'
import AppIcon from '@/components/AppIcon.vue'

const site = useSiteStore()
</script>
<template>
  <footer class="footer">
    <div class="foot-orbit" aria-hidden="true"><AppIcon name="spark" /></div>
    <div class="foot-links">
      <AboutDialog />
      <slot />
      <a v-if="site.feedback" :href="site.feedback" target="_blank" rel="noopener noreferrer">
        意见反馈
      </a>
    </div>
    <p class="footnote">
      {{ site.config?.site.disclaimer || '信息来自公开渠道，本站不存储文件，不保证链接有效性' }}
    </p>
  </footer>
</template>
