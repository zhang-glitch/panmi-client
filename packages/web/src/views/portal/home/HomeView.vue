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
import HomeExplore from './HomeExplore.vue'
import HomeWordmark from './HomeWordmark.vue'
import AuthorEntrance from './AuthorEntrance.vue'

const site = useSiteStore()
const router = useRouter()
const first = ref(!read('panmi-visited'))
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
      <div class="home-signature">
        <HomeWordmark />
        <AuthorEntrance />
      </div>
      <p>{{ site.config?.site.slogan || '搜索云端，发现好资料' }}</p>
    </div>
    <SearchBox keyword="" @search="navigate" />
    <section class="hot" v-if="words.length">
      <div class="hot-heading">
        <h2>
          <AppIcon name="hot" />
          热词榜
        </h2>
      </div>
      <div class="words">
        <button v-for="word in words" :key="word" :title="word" @click="navigate(word)">
          <span>{{ word }}</span>
        </button>
      </div>
    </section>
  </div>
  <HomeExplore @search="navigate" />
</template>

<style src="./home.css"></style>
