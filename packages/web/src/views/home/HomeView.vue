<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import SearchBox from '@/components/search/SearchBox.vue'
import { getHotKeywords } from '@/api/search'
import { useSiteStore } from '@/stores/site'
import { read, write } from '@/utils/storage'
import { sky } from './orbit'

const site = useSiteStore()
const router = useRouter()
const hot = ref<string[]>([])
const first = ref(!read('panmi-visited'))
const words = computed(() => (hot.value.length ? hot.value : site.config?.site.hotKeywords || []))
function dismiss() {
  first.value = false
  write('panmi-visited', '1')
}

onMounted(async () => {
  try {
    hot.value = (await getHotKeywords()).items
  } catch {
    /* 配置中的热词可在统计服务不可用时展示。 */
  }
})
function navigate(keyword: string) {
  dismiss()
  router.push({ name: 'search', query: { keyword, range: 'all', sort: 'latest' } })
}
</script>
<template>
  <div style="display: contents" v-html="sky" />
  <div id="firstTip" v-if="first && site.config?.site.firstVisitTip">
    <AppIcon name="info" :size="15" />
    <span>{{ site.config.site.firstVisitTip }}</span>
    <button class="plain" aria-label="关闭提示" @click="dismiss">
      <AppIcon name="close" :size="14" />
    </button>
  </div>
  <div class="space">
    <div class="orbit-title">
      <!-- prettier-ignore -->
      <h1><span>Pan</span>Mi<i>✦</i></h1>
      <p>{{ site.config?.site.slogan || '搜索云端，发现好资料' }}</p>
    </div>
    <SearchBox keyword="" @search="navigate" />
    <section class="hot" v-if="words.length">
      <h2>
        <AppIcon name="hot" />
        热词榜
      </h2>
      <div class="words">
        <button v-for="(word, i) in words" :key="word" @click="navigate(word)">
          <em>{{ String(i + 1).padStart(2, '0') }}</em>
          {{ word }}
          <AppIcon name="jump" :size="15" />
        </button>
      </div>
    </section>
  </div>
</template>

<style src="./home.css"></style>
