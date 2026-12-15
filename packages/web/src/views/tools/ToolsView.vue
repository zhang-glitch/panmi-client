<script setup lang="ts">
import { useToolsCatalog } from './useToolsCatalog'
const { categories, keyword, category, rows, loading, warning, error, cursor, load } = useToolsCatalog()
</script>
<template>
  <div class="wrap stack">
    <h1>工具库</h1>
    <input
      type="search"
      v-model.trim="keyword"
      maxlength="50"
      placeholder="搜索工具"
      aria-label="搜索工具"
    />
    <div class="buttonrow">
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
    <p v-if="warning">{{ warning }}</p>
    <div class="grid">
      <article class="tool" v-for="tool in rows" :key="tool.url">
        <h3>
          <a :href="tool.url" target="_blank" rel="noopener noreferrer">{{ tool.name }}</a>
        </h3>
        <p>{{ tool.description }}</p>
      </article>
    </div>
    <div role="status" class="end">
      <template v-if="loading">加载中…</template>
      <template v-else-if="error">
        {{ error }}
        <button @click="load">重试</button>
      </template>
      <button v-else-if="cursor" @click="load">加载更多</button>
      <template v-else-if="!rows.length">暂无结果</template>
    </div>
  </div>
</template>
