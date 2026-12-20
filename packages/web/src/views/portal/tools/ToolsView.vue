<script setup lang="ts">
import { ref, computed } from 'vue'
import AppInput from '@/components/AppInput.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import SubmissionDialog from '@/modules/tools/SubmissionDialog.vue'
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
  warning,
  error,
  cursor,
  load,
} = useToolsCatalog()
const { submitting, submit, favorite, pending, failure } = useToolActions(rows, refresh)
const expanded = ref(false)
const categoryLabel = computed(() => categories.value.find((t) => t.code === category.value)?.label)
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
    <div class="filter-block" :class="{ expanded }">
      <div class="buttonrow categories" aria-label="分类">
        <button
          class="chip"
          v-for="t in categories"
          :key="t.code"
          :aria-pressed="category === t.code"
          @click="category = t.code"
        >
          {{ t.label }}
        </button>
      </div>
      <div class="buttonrow tags" v-if="tags.length">
        <button v-for="t in tags" :key="t" :aria-pressed="tag === t" @click="tag = tag === t ? '' : t">
          # {{ t }}
        </button>
      </div>
      <button
        v-if="categories.length > 3 || tags.length"
        class="filter-toggle"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ expanded ? '收起筛选' : '全部筛选' }}
        <span aria-hidden="true">{{ expanded ? '−' : '＋' }}</span>
      </button>
      <div v-if="category || tag" class="picked buttonrow">
        <button v-if="category" class="chip" @click="category = ''">{{ categoryLabel }} ×</button>
        <button v-if="tag" class="chip" @click="tag = ''"># {{ tag }} ×</button>
        <button class="link" @click="clear">{{ keyword ? '清空搜索和筛选' : '清除筛选' }}</button>
      </div>
    </div>
    <p v-if="warning">{{ warning }}</p>
    <p v-if="failure" role="alert">{{ failure }}</p>
    <div class="grid">
      <ToolCard
        v-for="tool in rows"
        :key="tool.id"
        :tool
        :busy="pending.has(tool.id)"
        @favorite="favorite(tool.id, !tool.isFavorite)"
      />
    </div>
    <div role="status" class="end">
      <template v-if="loading"><BrandLoading /></template>
      <template v-else-if="error">
        {{ error }}
        <button @click="load">重试</button>
      </template>
      <button v-else-if="cursor" @click="load">加载更多</button>
      <template v-else-if="!rows.length">
        <span>
          {{ keyword || tag || category ? '没有符合条件的工具' : '还没有工具，欢迎提交第一个' }}
        </span>
        <button
          v-if="keyword || tag || category"
          class="quiet"
          :class="{ 'has-picked': tag || category }"
          @click="clear"
        >
          清空搜索和筛选
        </button>
      </template>
    </div>
    <SubmissionDialog v-if="submitting" @saved="saved" @close="submitting = false" />
  </div>
</template>
<style scoped>
.library {
  grid-template-columns: minmax(0, 1fr);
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
  border-radius: 30px;
  box-shadow: var(--soft);
}
label:focus-within {
  outline: 2px solid var(--teal);
}
.tags {
  border-top: var(--edge);
  padding-top: 8px;
  color: var(--muted);
  font-size: 13px;
}
.tags button {
  min-height: 36px;
  padding: 0 9px;
  white-space: normal;
  overflow-wrap: anywhere;
}
.tags [aria-pressed='true'] {
  color: var(--accent);
  font-weight: bold;
  background: var(--tint);
  border-radius: 18px;
}
.library :deep(:focus) {
  scroll-margin: 76px 0 100px;
}
.filter-block {
  display: grid;
  gap: 10px;
}
.filter-toggle,
.picked {
  display: none;
}
@media (max-width: 720px) {
  .filter-block {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
    align-items: center;
  }
  .filter-toggle {
    display: block;
    grid-area: 1/2;
    font-size: 13px;
    color: var(--accent);
    background: var(--tint);
    border-radius: 12px;
    padding: 0 10px;
    min-height: 40px;
  }
  .categories {
    grid-area: 1/1;
    gap: 4px;
  }
  .categories .chip {
    padding-inline: 9px;
    font-size: 13px;
  }
  .filter-block:not(.expanded) .categories button:nth-child(n + 4),
  .filter-block:not(.expanded) .tags {
    display: none;
  }
  .filter-block.expanded .categories {
    grid-area: 2/1/3/3;
  }
  .filter-block.expanded .tags {
    grid-column: 1/-1;
  }
  .filter-block.expanded:before {
    content: '工具分类';
    font-weight: 600;
  }
  .end .has-picked {
    display: none;
  }
  .picked {
    display: flex;
    grid-column: 1/-1;
    font-size: 13px;
  }
  .picked .chip {
    background: var(--tint);
    color: var(--accent);
    min-height: 34px;
  }
}
</style>
