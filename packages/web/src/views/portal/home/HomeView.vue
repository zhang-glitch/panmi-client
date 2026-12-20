<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import SearchBox from '@/modules/search/SearchBox.vue'
import { useHotKeywords } from './useHotKeywords'
import { useSiteStore } from '@/stores/site'
import { read, write } from '@/utils/storage'
import { sky } from './orbit'

const site = useSiteStore()
const router = useRouter()
const first = ref(!read('panmi-visited'))
const expanded = ref(false)
const words = useHotKeywords()
function dismiss() {
  first.value = false
  write('panmi-visited', '1')
}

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
        <button
          class="more-words"
          v-if="words.length > 8"
          aria-controls="hot-keywords"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          {{ expanded ? '收起热词' : '全部热词' }}
          <AppIcon name="down" :size="14" />
        </button>
      </h2>
      <div id="hot-keywords" class="words">
        <button
          v-for="(word, i) in expanded ? words : words.slice(0, 8)"
          :key="word"
          @click="navigate(word)"
        >
          <em>{{ String(i + 1).padStart(2, '0') }}</em>
          {{ word }}
          <AppIcon name="jump" :size="15" />
        </button>
      </div>
    </section>
  </div>
</template>

<style src="./home.css"></style>
