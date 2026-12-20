<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import { useRouter } from 'vue-router'
import { useSiteStore } from '@/stores/site'
import { formatDate } from '@/utils/format'
import AppIcon from '@/components/AppIcon.vue'
import { useUnlocked } from '../composables/useUnlocked'
import RecordFooter from '../components/RecordFooter.vue'

const site = useSiteStore()
const router = useRouter()
const { rows, loading, error, cursor, next, keyword } = useUnlocked()
</script>
<template>
  <label class="unlocked-search">
    <AppIcon name="search" />
    <AppInput
      embedded
      type="search"
      maxlength="50"
      v-model.trim="keyword"
      placeholder="搜索已解锁资源"
      aria-label="搜索已解锁资源"
    />
  </label>
  <article v-for="item in rows" :key="item.id" class="account-row">
    <div>
      <strong>{{ item.title }}</strong>
      <small>
        <template v-if="item.available">{{ site.driveLabel(item.type) }} · {{ item.source }} ·</template>
        {{ formatDate(item.unlockedAt) }} 解锁
      </small>
    </div>
    <button
      class="quiet"
      v-if="item.available"
      @click="router.push('/resource/' + encodeURIComponent(item.id))"
    >
      查看详情
    </button>
    <span v-else>已不可用</span>
  </article>
  <RecordFooter :loading :error :cursor :empty="!rows.length" @next="next">
    暂无匹配的已解锁资源
    <button class="link" v-if="keyword" @click="keyword = ''">清空筛选</button>
    <RouterLink class="link" v-else to="/">去搜索</RouterLink>
  </RecordFooter>
</template>
