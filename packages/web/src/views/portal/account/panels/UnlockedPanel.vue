<script setup lang="ts">
import StatusDot from '@/components/StatusDot.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { computed, useTemplateRef, watch } from 'vue'
import AppInput from '@/components/AppInput.vue'
import { RouterLink } from 'vue-router'
import { useSiteStore } from '@/stores/site'
import { formatDate } from '@/utils/format'
import AppIcon from '@/components/AppIcon.vue'
import { useUnlocked } from '../composables/useUnlocked'
import RecordFooter from '../components/RecordFooter.vue'
import VirtualList from '@/modules/records/VirtualList.vue'

const site = useSiteStore()
const { replacing, rows, loading, error, cursor, paged, next, keyword } = useUnlocked()
const list = useTemplateRef<HTMLDivElement>('list')
// 从吸顶搜索框重新筛选时，让新结果从第一条开始显示。
watch(replacing, (busy) => {
  if (busy && list.value && list.value.getBoundingClientRect().top < 0) {
    list.value.scrollIntoView({ block: 'start', behavior: 'instant' })
  }
})
// 有解锁记录或带关键词进入时才展示。开始筛选后即使清空输入或请求失败，也保留焦点。
const showSearch = computed<boolean>((visible) => visible || !!keyword.value || rows.value.length > 0)
const emit = defineEmits<{ keyword: [value: string] }>()
watch(keyword, (value) => emit('keyword', value), { immediate: true, flush: 'sync' })
</script>
<template>
  <div
    ref="list"
    :class="showSearch ? 'refresh-region record-list unlocked' : 'record-placeholder'"
    :aria-busy="replacing"
  >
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
      <BrandLoading v-if="replacing" compact icon-only />
    </label>
    <div v-if="rows.length" class="record-heading" aria-hidden="true">
      <span>资源名称</span>
      <span>解锁日期</span>
      <span>操作</span>
    </div>
    <VirtualList v-if="rows.length" v-slot="{ batch }" :items="rows">
      <article :inert="replacing" v-for="item in batch" :key="item.id" class="account-row unlocked-row">
        <div class="record-item">
          <span class="record-icon" aria-hidden="true"><AppIcon name="file" :size="20" /></span>
          <div>
            <RouterLink
              v-if="item.available"
              class="record-text"
              :title="item.title"
              :to="'/resource/' + encodeURIComponent(item.id)"
            >
              {{ item.title }}
            </RouterLink>
            <strong v-else class="record-text" :title="item.title">{{ item.title }}</strong>
            <small
              class="record-text"
              v-if="item.available"
              :title="site.driveLabel(item.type) + ' · ' + item.source"
            >
              {{ site.driveLabel(item.type) }} · {{ item.source }}
            </small>
          </div>
        </div>
        <time :datetime="item.unlockedAt">
          {{ formatDate(item.unlockedAt) }}
          <span class="compact-label">解锁</span>
        </time>
        <RouterLink
          class="open-resource"
          aria-label="查看详情"
          v-if="item.available"
          :to="'/resource/' + encodeURIComponent(item.id)"
        >
          <span>查看详情</span>
          <AppIcon name="arrow" class="entry-arrow" />
        </RouterLink>
        <StatusDot v-else type="default" class="unavailable">已不可用</StatusDot>
      </article>
    </VirtualList>
    <RecordFooter
      :icon="keyword ? 'search' : 'file'"
      :title="keyword ? '暂无匹配的已解锁资源' : '还没有解锁过资源'"
      v-if="!replacing"
      :loading
      :error
      :cursor
      :paged
      :empty="!rows.length"
      @next="next"
    >
      <button class="link" v-if="keyword" @click="keyword = ''">清空筛选</button>
      <RouterLink class="link" v-else to="/">
        去搜索
        <AppIcon name="arrow" :size="16" />
      </RouterLink>
    </RecordFooter>
  </div>
</template>
