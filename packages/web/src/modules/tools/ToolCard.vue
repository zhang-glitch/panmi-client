<script setup lang="ts">
import { ElDialog } from 'element-plus'
import { useSiteStore } from '@/stores/site'
import { ref, computed, onDeactivated } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import CopyIcon from '@/components/CopyIcon.vue'
import type { Tool } from '@/api/tools'
import { useCopy } from '@/components/useCopy'
import { formatDate } from '@/utils/format'
import ToolIcon from './ToolIcon.vue'
const props = withDefaults(
  defineProps<{
    tool: Tool
    busy: boolean
    grouped?: boolean
    saved?: boolean
    disabled?: boolean
    selectedTags?: string[]
  }>(),
  { saved: undefined },
)
const { copy, copied, manual, reset } = useCopy()
const domain = computed(() => (URL.canParse(props.tool.url) ? new URL(props.tool.url).hostname : ''))
const site = useSiteStore()
const favorite = computed(() => props.saved ?? !!props.tool.isFavorite)
const listed = computed(() => props.tool.listedAt && formatDate(props.tool.listedAt))
const updated = computed(() => props.tool.publishedAt && formatDate(props.tool.publishedAt))
const changedSinceListing = computed(() => updated.value && updated.value !== listed.value)
const category = computed(
  () =>
    site.config?.tools.categories.find((item) => item.code === props.tool.category)?.label ??
    props.tool.category,
)
defineEmits<{ favorite: []; tag: [value: string] }>()
const details = ref(false)
onDeactivated(() => {
  details.value = false
})
</script>
<template>
  <article class="content-card tool-card">
    <a
      class="card-hit"
      :href="tool.url"
      target="_blank"
      rel="noopener noreferrer"
      tabindex="-1"
      aria-hidden="true"
    ></a>
    <div class="tool-heading">
      <ToolIcon :tool />
      <div class="identity">
        <h3>
          <a :href="tool.url" target="_blank" rel="noopener noreferrer">
            <span class="tool-name" :title="tool.name">{{ tool.name }}</span>
          </a>
        </h3>
        <span v-if="domain" class="byline">
          <span :title="domain">{{ domain }}</span>
          <AppIcon name="jump" :size="12" />
        </span>
      </div>
      <button
        class="plain favorite"
        type="button"
        :title="favorite ? '取消收藏' : '收藏工具'"
        :aria-label="favorite ? '取消收藏' : '收藏工具'"
        :aria-pressed="favorite"
        :disabled="busy || disabled"
        @click="$emit('favorite')"
      >
        <AppIcon name="heart" :size="19" />
      </button>
    </div>
    <p :title="tool.description">{{ tool.description }}</p>
    <div class="tool-meta">
      <span v-if="category && !grouped" class="category" :title="category">{{ category }}</span>
      <span class="tag-list" v-if="tool.tags?.length">
        <template v-for="label in tool.tags.slice(0, 2)" :key="label">
          <button
            v-if="selectedTags"
            class="tool-tag-choice"
            :title="label"
            :aria-pressed="selectedTags.includes(label)"
            @click="$emit('tag', label)"
          >
            <span>#{{ label }}</span>
          </button>
          <span v-else :title="label">#{{ label }}</span>
        </template>
      </span>
      <span v-if="tool.tags?.length > 2" class="tag-count">+{{ tool.tags.length - 2 }}</span>
      <div class="tool-controls">
        <button
          class="more"
          type="button"
          aria-haspopup="dialog"
          :data-open="details ? '' : undefined"
          :aria-label="'查看工具详情 ' + tool.name"
          @click="details = true"
        >
          详情
        </button>
        <slot />
      </div>
    </div>
  </article>
  <ElDialog
    v-if="details"
    class="tool-preview"
    :lock-scroll="false"
    v-model="details"
    title="工具详情"
    width="min(512px,92%)"
    :show-close="false"
    @close="reset"
    align-center
    append-to-body
  >
    <template #header="{ close }">
      <button type="button" aria-label="关闭" class="close-preview" @click="close">
        <AppIcon name="close" :size="18" />
      </button>
    </template>
    <div class="tool-detail">
      <div class="detail-content">
        <div class="detail-heading">
          <ToolIcon :tool />
          <div>
            <h2>{{ tool.name }}</h2>
            <button
              class="address"
              type="button"
              title="复制链接"
              aria-label="复制链接"
              @click="copy(tool.url)"
            >
              <span :title="tool.url">{{ domain || tool.url }}</span>
              <CopyIcon :copied="!!copied" :size="15" />
            </button>
            <span class="visually-hidden" role="status">{{ copied ? '链接已复制' : '' }}</span>
          </div>
        </div>
        <input
          v-if="manual"
          aria-label="手动复制网址"
          readonly
          :value="manual"
          @focus="($event.target as HTMLInputElement).select()"
        />
        <p v-if="tool.description">{{ tool.description }}</p>
        <div v-if="category || tool.tags?.length" class="detail-tags">
          <span v-if="category" class="detail-category">{{ category }}</span>
          <span v-for="tag in tool.tags" :key="tag">{{ tag }}</span>
        </div>
        <div v-if="tool.submitterName || listed || updated || site.feedback" class="detail-source">
          <span v-if="tool.submitterName" class="author">
            <AppIcon name="user" :size="14" />
            {{ tool.submitterName }} 分享
          </span>
          <span v-if="changedSinceListing" :title="listed ? listed + ' 收录' : undefined">
            <span v-if="listed" class="visually-hidden">{{ listed }} 收录，</span>
            {{ updated }} 更新
          </span>
          <span v-else-if="listed">{{ listed }} 收录</span>
          <a
            v-if="site.feedback"
            class="correction"
            :href="site.feedback"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="反馈链接失效或信息有误"
            title="反馈链接失效或信息有误"
          >
            纠错
          </a>
        </div>
      </div>
      <div class="detail-actions">
        <button
          type="button"
          class="save-tool"
          :title="favorite ? '取消收藏' : '收藏工具'"
          :disabled="busy || disabled"
          :aria-pressed="favorite"
          @click="$emit('favorite')"
        >
          <AppIcon name="heart" :size="18" />
          {{ favorite ? '已收藏' : '收藏' }}
        </button>
        <a class="visit-tool" :href="tool.url" target="_blank" rel="noopener noreferrer">
          访问工具
          <AppIcon name="jump" :size="17" />
        </a>
      </div>
    </div>
  </ElDialog>
</template>
<style scoped src="./tool-card.css"></style>
