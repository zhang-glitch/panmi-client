<script setup lang="ts">
import { computed, provide, reactive, useTemplateRef, watch, watchEffect, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import RetryNote from '@/components/RetryNote.vue'
import { pageRequests } from '@/components/useLoadingRoom'
import { useSiteStore } from '@/stores/site'
import { hasImageDetail } from '@/modules/site/hasImageDetail'
import PortalHeader from './components/PortalHeader.vue'
import QrRail from './components/QrRail.vue'
import PortalFooter from './components/PortalFooter.vue'
import PortalNav from './components/PortalNav.vue'

const route = useRoute()
const site = useSiteStore()
const active = reactive(new Set<symbol>())
provide(pageRequests, {
  active,
  retryConfig() {
    if (site.failed) void site.load()
  },
})
// 使用侧栏已按需加载的图片。只在工具库收起不可用入口，同步释放正文宽度。
const unavailable = reactive(new Set<string>())
const rail = useTemplateRef<InstanceType<typeof QrRail>>('rail')
const checked = new WeakSet<HTMLImageElement>()
watch(
  () => site.codes,
  () => unavailable.clear(),
)
const codes = computed(() =>
  route.name === 'tools'
    ? site.codes.filter(
        (code) => code.imageUrl?.trim() && code.name?.trim() && !unavailable.has(code.imageUrl),
      )
    : site.codes,
)
function checkCode(image: EventTarget | null) {
  if (!(image instanceof HTMLImageElement)) return
  const url = image.getAttribute('src')
  if (!url || !image.complete || checked.has(image)) return
  if (!image.naturalWidth) {
    unavailable.add(url)
    return
  }
  // 首页等页面只记录加载结果，工具库才需要读取像素。QrPreview 按 src 更换图片节点。
  if (route.name === 'tools') {
    checked.add(image)
    if (!hasImageDetail(image)) {
      unavailable.add(url)
      return
    }
  }
  unavailable.delete(url)
}
watch(
  () => route.name === 'tools',
  (active) => {
    if (active) for (const image of rail.value?.loadedImages() ?? []) checkCode(image)
  },
)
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
  <main id="main" :class="{ 'with-codes': codes.length > 0 }">
    <!-- 只有榜单依赖站点配置才能显示。其他页面保留可用内容，不在末尾额外撑一屏。 -->
    <RetryNote
      v-if="site.failed && !active.size"
      standalone
      :fill="route.name === 'github' && !site.config"
      class="retry"
      message="站点配置暂不可用"
      @retry="site.load"
    />
    <!-- 缓存只属于门户，切出门户布局时一并销毁。 -->
    <RouterView v-slot="{ Component, route }">
      <KeepAlive include="HomeView,SearchView,ToolsView,GithubView">
        <component :is="Component" :key="route.path" />
      </KeepAlive>
    </RouterView>
  </main>
  <PortalFooter>
    <QrRail
      v-if="codes.length"
      ref="rail"
      :codes
      @load.capture="checkCode($event.target)"
      @error.capture="checkCode($event.target)"
    />
  </PortalFooter>
  <PortalNav mobile />
</template>

<style src="./portal.css"></style>
