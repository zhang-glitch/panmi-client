<script setup lang="ts">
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
      <input
        type="search"
        v-model.trim="keyword"
        maxlength="50"
        placeholder="搜索工具名称、简介或标签"
        aria-label="搜索工具"
      />
    </label>
    <div class="buttonrow" aria-label="分类">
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
      <template v-if="loading">加载中…</template>
      <template v-else-if="error">
        {{ error }}
        <button @click="load">重试</button>
      </template>
      <button v-else-if="cursor" @click="load">加载更多</button>
      <template v-else-if="!rows.length">
        暂无结果
        <button v-if="keyword || tag || category" class="quiet" @click="clear">清空搜索和筛选</button>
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
label input {
  border: none;
  flex: 1;
  color: var(--ink);
  background: none;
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
</style>
