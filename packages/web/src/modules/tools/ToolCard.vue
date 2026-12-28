<script setup lang="ts">
import { ElDialog } from 'element-plus'
import BrandLoading from '@/components/BrandLoading.vue'
import { useSiteStore } from '@/stores/site'
import { ref, computed, onDeactivated } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import type { Tool } from '@/api/tools'
import { useCopy } from '@/components/useCopy'
import { formatDate } from '@/utils/format'
import { categoryIcon } from './categoryIcon'
const props = defineProps<{
  tool: Tool
  busy: boolean
  grouped?: boolean
  saved?: boolean
  disabled?: boolean
  selectedTags?: string[]
}>()
const { copy, copied, manual, reset } = useCopy()
const domain = computed(() => (URL.canParse(props.tool.url) ? new URL(props.tool.url).hostname : ''))
const site = useSiteStore()
const favorite = computed(() => props.saved || !!props.tool.isFavorite)
const icon = computed(() => categoryIcon(props.tool.category))
const category = computed(
  () =>
    site.config?.tools.categories.find((item) => item.code === props.tool.category)?.label ??
    props.tool.category,
)
defineEmits<{ favorite: []; tag: [value: string] }>()
const failedIcon = ref('')
const details = ref(false)
onDeactivated(() => {
  details.value = false
})
</script>
<template>
  <article class="content-card tool-card">
    <div class="tool-heading">
      <img
        v-if="tool.iconUrl && failedIcon !== tool.iconUrl"
        class="tool-icon"
        :src="tool.iconUrl"
        loading="lazy"
        decoding="async"
        alt=""
        referrerpolicy="no-referrer"
        @error="failedIcon = tool.iconUrl"
      />
      <span v-else class="tool-icon" :data-kind="icon" aria-hidden="true">
        <AppIcon v-if="icon" :name="icon" :size="23" />
        <b v-else>{{ Array.from(tool.name)[0]?.toUpperCase() }}</b>
      </span>
      <div class="identity">
        <h3>
          <a :href="tool.url" :title="tool.name" target="_blank" rel="noopener noreferrer">
            <span class="tool-name">{{ tool.name }}</span>
          </a>
        </h3>
        <span class="byline">
          <span>{{ domain }}</span>
          <AppIcon name="jump" :size="12" />
        </span>
      </div>
      <button
        class="plain favorite"
        :title="favorite ? '取消收藏' : '收藏工具'"
        :aria-label="favorite ? '取消收藏' : '收藏工具'"
        :aria-pressed="favorite"
        :disabled="busy || disabled"
        @click="$emit('favorite')"
      >
        <BrandLoading compact icon-only v-if="busy" />
        <AppIcon v-else name="heart" :size="19" />
      </button>
    </div>
    <p v-if="tool.description">{{ tool.description }}</p>
    <div class="tool-meta">
      <span v-if="category && !grouped" class="category">{{ category }}</span>
      <span class="tag-list" v-if="tool.tags?.length">
        <template v-for="label in tool.tags.slice(0, 2)" :key="label">
          <button
            v-if="selectedTags"
            :title="label"
            :aria-pressed="selectedTags.includes(label)"
            @click="$emit('tag', label)"
          >
            #{{ label }}
          </button>
          <span v-else>#{{ label }}</span>
        </template>
      </span>
      <span v-if="tool.tags?.length > 2" class="tag-count">+{{ tool.tags.length - 2 }}</span>
      <button
        class="more"
        type="button"
        aria-haspopup="dialog"
        :aria-label="'查看工具详情 ' + tool.name"
        @click="details = true"
      >
        详情
      </button>
      <slot />
    </div>
  </article>
  <ElDialog
    v-if="details"
    v-model="details"
    title="工具详情"
    width="min(474px,92%)"
    @closed="reset"
    align-center
    append-to-body
  >
    <div class="tool-detail">
      <div class="detail-heading">
        <span class="tool-icon" :data-kind="icon"><AppIcon :name="icon || 'tools'" :size="23" /></span>
        <div>
          <strong>{{ tool.name }}</strong>
          <button
            class="address"
            type="button"
            :title="copied ? '已复制' : '复制链接'"
            :aria-label="copied ? '已复制' : '复制链接'"
            @click="copy(tool.url)"
          >
            <span :title="tool.url">{{ copied ? '已复制' : tool.url }}</span>
            <AppIcon :name="copied ? 'check' : 'copy'" :size="15" />
          </button>
        </div>
      </div>
      <p>{{ tool.description }}</p>
      <small v-if="category || tool.tags?.length">
        {{ [category, ...(tool.tags || [])].filter(Boolean).join(' · ') }}
      </small>
      <small v-if="tool.submitterName">由 {{ tool.submitterName }} 分享</small>
      <small v-if="tool.listedAt">{{ formatDate(tool.listedAt) }} 收录</small>
      <small
        v-if="
          tool.publishedAt &&
          (!tool.listedAt || formatDate(tool.publishedAt) !== formatDate(tool.listedAt))
        "
      >
        {{ formatDate(tool.publishedAt) }} 更新
      </small>
      <a
        v-if="site.feedback"
        class="correction"
        :href="site.feedback"
        target="_blank"
        rel="noopener noreferrer"
      >
        <AppIcon name="feedback" :size="16" />
        反馈链接失效或信息有误
        <AppIcon name="jump" :size="13" />
      </a>
      <div class="detail-actions">
        <button
          class="quiet"
          :disabled="busy || disabled"
          :aria-pressed="favorite"
          @click="$emit('favorite')"
        >
          <AppIcon name="heart" :size="16" />
          {{ favorite ? '已收藏' : '收藏' }}
        </button>
        <a class="primary" :href="tool.url" target="_blank" rel="noopener noreferrer">
          访问工具
          <AppIcon name="jump" :size="15" />
        </a>
      </div>
      <input
        v-if="manual"
        aria-label="手动复制网址"
        readonly
        :value="manual"
        @focus="($event.target as HTMLInputElement).select()"
      />
    </div>
  </ElDialog>
</template>
<style scoped src="./tool-card.css"></style>
