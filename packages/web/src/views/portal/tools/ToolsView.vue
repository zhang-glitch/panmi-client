<script setup lang="ts">
import { computed } from 'vue'
import AppInput from '@/components/AppInput.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import SubmissionDialog from '@/modules/tools/SubmissionDialog.vue'
import ToolFilterRow from './components/ToolFilterRow.vue'
import ToolCard from './components/ToolCard.vue'
import { useToolActions } from './composables/useToolActions'
import { useToolsCatalog } from './composables/useToolsCatalog'
const router = useRouter()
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
const { submitting, submit, favorite, pending, failure } = useToolActions(rows, refresh)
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
        v-model.trim="keyword"
        maxlength="50"
        placeholder="搜索工具名称、简介或标签"
        aria-label="搜索工具"
      />
    </label>
    <div class="filter-block">
      <ToolFilterRow v-model="category" :items="categories" />
      <ToolFilterRow v-if="tagOptions.length" v-model="tag" :items="tagOptions" tags />
    </div>
    <p v-if="warning">{{ warning }}</p>
    <p v-if="failure" role="alert">{{ failure }}</p>
    <div class="catalog-results" :aria-busy="loading">
      <div v-if="replacing" class="catalog-loading"><BrandLoading /></div>
      <div v-if="rows.length" class="grid" :class="{ updating: replacing }">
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
        <template v-else-if="error">
          {{ error }}
          <button @click="load">重试</button>
        </template>
        <button v-else-if="cursor" @click="load">加载更多</button>
        <div v-else-if="noMatches" class="catalog-empty">
          <span class="empty-symbol" aria-hidden="true">
            <AppIcon :name="filtered ? 'search' : 'tools'" :size="29" />
            <AppIcon name="spark" :size="17" />
          </span>
          <template v-if="filtered">
            <h2>{{ emptyTitle }}</h2>
            <p v-if="keyword && (category || tag)">试试其他关键词，或减少筛选条件。</p>
            <p v-else-if="keyword">换个更简短的关键词试试。</p>
            <p v-else-if="category && !tag">试试其他分类，或提交你常用的工具。</p>
            <p v-else>换个标签，或查看全部工具。</p>
            <button class="quiet" @click="clear">
              {{ keyword && (category || tag) ? '清空搜索和筛选' : '查看全部工具' }}
            </button>
          </template>
          <h2 v-else>还没有工具，欢迎提交第一个</h2>
        </div>
      </div>
    </div>
    <SubmissionDialog v-if="submitting" @saved="saved" @close="submitting = false" />
  </div>
</template>
<style scoped>
.library {
  grid-template-columns: minmax(0, 1fr);
}
.catalog-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  justify-content: center;
  padding: 8px 12px;
  min-height: var(--feedback-height);
}
.empty-symbol {
  display: grid;
  place-items: center;
  position: relative;
  width: 62px;
  height: 62px;
  border-radius: 50%;
  color: var(--accent);
  background: var(--tint);
  margin-bottom: 8px;
}
.empty-symbol svg:last-child {
  position: absolute;
  top: 2px;
  right: 1px;
  color: var(--teal);
}
.catalog-empty h2 {
  max-width: 32em;
  overflow-wrap: anywhere;
  font-size: 18px;
  line-height: 1.55;
  color: var(--ink);
}
.catalog-empty p {
  font-size: 14px;
}
.catalog-empty button {
  margin-top: 12px;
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
  display: grid;
  place-items: center;
  min-height: var(--feedback-height);
}
.end:has(.catalog-empty),
.end:empty {
  padding: 0;
}
.grid.updating {
  visibility: hidden;
}
@media (max-height: 650px) and (max-width: 720px) {
  .catalog-results {
    --feedback-height: 175px;
  }
  .catalog-empty {
    gap: 5px;
    padding: 4px;
  }
  .catalog-empty h2 {
    font-size: 16px;
  }
  .empty-symbol {
    width: 46px;
    height: 46px;
    margin-bottom: 2px;
  }
  .catalog-empty button {
    margin-top: 5px;
  }
}
</style>
