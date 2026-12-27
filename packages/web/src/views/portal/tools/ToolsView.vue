<script setup lang="ts">
import EmptyState from '@/components/EmptyState.vue'
import { computed } from 'vue'
import AppInput from '@/components/AppInput.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { useRouter } from 'vue-router'
import { useSiteStore } from '@/stores/site'
import AppIcon from '@/components/AppIcon.vue'
import SubmissionDialog from '@/modules/tools/SubmissionDialog.vue'
import ToolFilterRow from './components/ToolFilterRow.vue'
import ToolCard from '@/modules/tools/ToolCard.vue'
import { useToolActions } from './composables/useToolActions'
import { useToolsCatalog } from './composables/useToolsCatalog'
const router = useRouter()
const site = useSiteStore()
const intro = computed(() => site.config?.tools.libraryIntro?.trim())
const {
  refresh,
  categories,
  keyword,
  category,
  tag,
  tags,
  clear,
  rows,
  loading,
  showProgress,
  warning,
  error,
  cursor,
  load,
} = useToolsCatalog()
const { submitting, submit, favorite, pending, failure } = useToolActions()
const tagOptions = computed(() => tags.value.map((label) => ({ code: label, label })))
const replacing = computed(() => showProgress.value && !cursor.value)
const categoryLabel = computed(() => categories.value.find((t) => t.code === category.value)?.label)
const filtered = computed(() => !!(keyword.value || tag.value || category.value))
const noMatches = computed(() => !loading.value && !error.value && !cursor.value && !rows.value.length)
const emptyTitle = computed(() => {
  if (keyword.value) return '没有找到与「' + keyword.value + '」相关的工具'
  if (categoryLabel.value && category.value && !tag.value)
    return '「' + categoryLabel.value + '」暂时没有工具'
  if (tag.value && !category.value) return '暂无带有「' + tag.value + '」标签的工具'
  return '没有符合条件的工具'
})
function saved() {
  submitting.value = false
  router.push('/points?tab=submissions')
}
</script>
<template>
  <div class="wrap stack library">
    <div class="subhead">
      <h1>工具库</h1>
      <p v-if="intro" class="library-intro">{{ intro }}</p>
      <button class="primary" @click="submit" :disabled="categories.length === 1">
        <AppIcon name="plus" :size="16" />
        提交工具
      </button>
    </div>
    <label>
      <AppIcon name="search" />
      <AppInput
        embedded
        type="search"
        enterkeyhint="search"
        dismiss-on-enter
        v-model.trim="keyword"
        maxlength="50"
        placeholder="搜索名称、简介或标签"
        aria-label="搜索工具"
      />
    </label>
    <div class="filter-block">
      <ToolFilterRow v-model="category" :items="categories" />
      <ToolFilterRow v-if="tagOptions.length" v-model="tag" :items="tagOptions" tags />
    </div>
    <p v-if="warning">{{ warning }}</p>
    <p v-if="failure" role="alert">{{ failure }}</p>
    <div v-if="error && rows.length && !cursor" role="alert" class="retry-note">
      <span>{{ error }}</span>
      <button class="quiet" @click="refresh">
        <AppIcon name="retry" :size="16" />
        重试
      </button>
    </div>
    <div class="catalog-results" :aria-busy="loading">
      <div v-if="replacing" class="catalog-loading"><BrandLoading /></div>
      <div v-if="rows.length" class="grid" :inert="loading && !cursor" :class="{ updating: replacing }">
        <ToolCard
          v-for="tool in rows"
          :key="tool.id"
          :tool
          :busy="pending.has(tool.id)"
          @favorite="favorite(tool.id, !tool.isFavorite)"
        />
      </div>
      <div v-if="!replacing" role="status" class="end">
        <template v-if="loading"><BrandLoading v-if="showProgress" compact /></template>
        <div v-else-if="error && (!rows.length || cursor)" class="retry-note" role="alert">
          <span>{{ error }}</span>
          <button class="quiet" @click="load">
            <AppIcon name="retry" :size="16" />
            重试
          </button>
        </div>
        <button v-else-if="cursor" @click="load">加载更多</button>
        <EmptyState
          v-else-if="noMatches"
          class="catalog-empty"
          :icon="filtered ? 'search' : 'tools'"
          :title="filtered ? emptyTitle : '还没有工具，欢迎提交第一个'"
        >
          <template v-if="filtered">
            <p v-if="keyword && (category || tag)">试试其他关键词，或减少筛选条件。</p>
            <p v-else-if="keyword">换个更简短的关键词试试。</p>
            <p v-else-if="category && !tag">试试其他分类，或提交你常用的工具。</p>
            <p v-else>换个标签，或查看全部工具。</p>
            <button class="quiet" @click="clear">
              {{ keyword && (category || tag) ? '清空搜索和筛选' : '查看全部工具' }}
            </button>
          </template>
        </EmptyState>
      </div>
    </div>
    <SubmissionDialog v-if="submitting" @saved="saved" @close="submitting = false" />
  </div>
</template>
<style scoped>
.library {
  grid-template-columns: minmax(0, 1fr);
}
.subhead {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  column-gap: 20px;
}
.subhead button {
  grid-area: 1 / 3;
}
.library-intro {
  margin: 0;
  font-size: 14px;
  color: var(--muted);
  overflow-wrap: anywhere;
}
@media (max-width: 720px) {
  .subhead {
    row-gap: 6px;
    column-gap: 0;
  }
  .library-intro {
    grid-area: 2 / 1 / 3 / -1;
    font-size: 13px;
  }
}
.catalog-empty {
  min-height: var(--feedback-height);
  padding: 8px 12px;
}
.catalog-empty button {
  margin-top: 10px;
}
label {
  display: flex;
  align-items: center;
  height: 50px;
  gap: 10px;
  position: sticky;
  top: 6px;
  z-index: 2;
  padding: 0 18px;
  color: var(--muted);
  background: var(--surface);
  border: var(--edge);
  border-radius: 14px;
  box-shadow: var(--soft);
}
label:focus-within {
  border-color: var(--blue);
}
.library :deep(:focus) {
  scroll-margin: 76px 0 100px;
}
.filter-block {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}
.catalog-results {
  --feedback-height: clamp(224px, 30vh, 270px);
  min-height: var(--feedback-height);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
}
.catalog-loading,
.grid {
  grid-area: 1/1;
}
.catalog-loading {
  position: relative;
  z-index: 1;
  pointer-events: none;
  display: grid;
  place-items: center;
  min-height: var(--feedback-height);
}
.end:has(.catalog-empty),
.end:empty {
  padding: 0;
}
.grid.updating {
  opacity: 0.25;
}
@media (max-height: 650px) and (max-width: 720px) {
  .catalog-results {
    --feedback-height: 175px;
  }
  .catalog-empty {
    gap: 5px;
    padding: 4px;
  }
}
</style>
