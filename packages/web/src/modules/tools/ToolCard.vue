<script setup lang="ts">
import { ElDialog } from 'element-plus'
import BrandLoading from '@/components/BrandLoading.vue'
import { useSiteStore } from '@/stores/site'
import { ref, computed, onDeactivated } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import type { Tool } from '@/api/tools'
const props = defineProps<{ tool: Tool; busy: boolean; saved?: boolean; disabled?: boolean }>()
const site = useSiteStore()
const favorite = computed(() => props.saved || !!props.tool.isFavorite)
const icons: Record<string, string> = {
  dev: 'code',
  ai: 'spark',
  productivity: 'list',
  design: 'edit',
  media: 'play',
  education: 'file',
  storage: 'cloud',
  browser: 'site',
  data: 'github',
  utility: 'search',
  collaboration: 'feedback',
  other: 'tools',
}
const icon = computed(() =>
  Object.hasOwn(icons, props.tool.category) ? icons[props.tool.category] : undefined,
)
const category = computed(
  () =>
    site.config?.tools.categories.find((item) => item.code === props.tool.category)?.label ??
    props.tool.category,
)
defineEmits<{ favorite: [] }>()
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
          <a :href="tool.url" target="_blank" rel="noopener noreferrer">
            <span class="tool-name">{{ tool.name }}</span>
            <AppIcon name="jump" :size="14" />
          </a>
        </h3>
        <span v-if="tool.submitterName" class="byline">
          <span>{{ tool.submitterName }}</span>
          分享
        </span>
      </div>
      <button
        class="plain"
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
      <span v-if="category" class="category">{{ category }}</span>
      <span class="tag-list" v-if="tool.tags?.length">{{ tool.tags.slice(0, 2).join('　') }}</span>
      <span v-if="tool.tags?.length > 2">+{{ tool.tags.length - 2 }}</span>
      <button
        class="more"
        type="button"
        aria-haspopup="dialog"
        :aria-label="'查看工具详情 ' + tool.name"
        @click="details = true"
      >
        详情
      </button>
    </div>
  </article>
  <ElDialog
    v-if="details"
    v-model="details"
    title="工具详情"
    width="min(440px,92%)"
    align-center
    append-to-body
  >
    <div class="tool-detail">
      <strong>{{ tool.name }}</strong>
      <a :href="tool.url" target="_blank" rel="noopener noreferrer">
        {{ tool.url }}
        <AppIcon name="jump" :size="13" />
      </a>
      <p>{{ tool.description }}</p>
      <small v-if="category || tool.tags?.length">
        {{ [category, ...(tool.tags || [])].filter(Boolean).join(' · ') }}
      </small>
      <small v-if="tool.submitterName">由 {{ tool.submitterName }} 分享</small>
    </div>
  </ElDialog>
</template>
<style scoped src="./tool-card.css"></style>
