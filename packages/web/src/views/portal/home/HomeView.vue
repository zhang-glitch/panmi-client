<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import SearchBox from '@/modules/search/SearchBox.vue'
import HomeNoticeBar from './HomeNoticeBar.vue'
import { useHomeNotice } from './useHomeNotice'
import { useHotKeywords } from './useHotKeywords'
import { useSiteStore } from '@/stores/site'
import { read, write } from '@/utils/storage'
import { sky } from './orbit'

const site = useSiteStore()
const router = useRouter()
const first = ref(!read('panmi-visited'))
const visibleLimit = 12
const expanded = ref(false)
const words = useHotKeywords()
const { notice, close, ready } = useHomeNotice()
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
  <HomeNoticeBar v-if="notice" :key="notice.id" :notice="notice" @dismiss="close" />
  <div id="firstTip" v-else-if="ready && first && site.config?.site.firstVisitTip">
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
      <div class="hot-heading">
        <h2>
          <AppIcon name="hot" />
          热词榜
        </h2>
        <button
          v-if="words.length > visibleLimit"
          class="more-words"
          aria-controls="extra-hot-keywords"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          {{ expanded ? '收起热词' : '全部热词' }}
          <AppIcon name="down" :size="14" />
        </button>
      </div>
      <div class="words">
        <button v-for="word in words.slice(0, visibleLimit)" :key="word" @click="navigate(word)">
          {{ word }}
        </button>
      </div>
      <!-- 新增标签独立换行，避免展开时重新居中已有标签。 -->
      <div v-if="words.length > visibleLimit" v-show="expanded" id="extra-hot-keywords" class="words">
        <button v-for="word in words.slice(visibleLimit)" :key="word" @click="navigate(word)">
          {{ word }}
        </button>
      </div>
    </section>
  </div>
</template>

<style src="./home.css"></style>
