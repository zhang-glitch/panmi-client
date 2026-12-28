<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import { computed, watch } from 'vue'
import AppInput from '@/components/AppInput.vue'
import { useRouter } from 'vue-router'
import { useSiteStore } from '@/stores/site'
import { formatDate } from '@/utils/format'
import AppIcon from '@/components/AppIcon.vue'
import { useUnlocked } from '../composables/useUnlocked'
import RecordFooter from '../components/RecordFooter.vue'

const site = useSiteStore()
const router = useRouter()
const { replacing, rows, loading, error, cursor, next, keyword } = useUnlocked()
// 有解锁记录或带关键词进入时才展示。开始筛选后即使清空输入或请求失败，也保留焦点。
const showSearch = computed<boolean>((visible) => visible || !!keyword.value || rows.value.length > 0)
const emit = defineEmits<{ keyword: [value: string] }>()
watch(keyword, (value) => emit('keyword', value), { immediate: true, flush: 'sync' })
</script>
<template>
  <label v-if="showSearch" class="unlocked-search">
    <AppIcon name="search" />
    <AppInput
      embedded
      type="search"
      enterkeyhint="search"
      dismiss-on-enter
      maxlength="50"
      v-model.trim="keyword"
      placeholder="搜索已解锁资源"
      aria-label="搜索已解锁资源"
    />
  </label>
  <div v-if="rows.length" class="refresh-region record-list" :aria-busy="replacing">
    <BrandLoading class="refresh-progress" v-if="replacing" />
    <article :inert="replacing" v-for="item in rows" :key="item.id" class="account-row unlocked-row">
      <span class="record-icon" aria-hidden="true"><AppIcon name="file" :size="20" /></span>
      <div>
        <strong>{{ item.title }}</strong>
        <small>
          <span v-if="item.available">{{ site.driveLabel(item.type) }} · {{ item.source }}</span>
          <time :datetime="item.unlockedAt">{{ formatDate(item.unlockedAt) }} 解锁</time>
        </small>
      </div>
      <button
        class="open-resource"
        aria-label="查看详情"
        v-if="item.available"
        @click="router.push('/resource/' + encodeURIComponent(item.id))"
      >
        <span>查看详情</span>
        <AppIcon name="arrow" :size="18" />
      </button>
      <span v-else>已不可用</span>
    </article>
  </div>
  <RecordFooter
    :icon="keyword ? 'search' : 'file'"
    :title="keyword ? '暂无匹配的已解锁资源' : '还没有解锁过资源'"
    v-if="!replacing"
    :loading
    :error
    :cursor
    :empty="!rows.length"
    @next="next"
  >
    <button class="link" v-if="keyword" @click="keyword = ''">清空筛选</button>
    <RouterLink class="link" v-else to="/">
      去搜索
      <AppIcon name="arrow" :size="16" />
    </RouterLink>
  </RecordFooter>
</template>
