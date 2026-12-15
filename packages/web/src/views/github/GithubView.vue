<script setup lang="ts">
import { useGithubRanking } from './useGithubRanking'
const { boards, board, selected, repositories, loading, warning, error, retry } = useGithubRanking()
</script>
<template>
  <div class="wrap stack">
    <h1>GitHub 榜</h1>
    <div class="buttonrow">
      <button
        class="chip"
        v-for="item in boards"
        :key="item.id"
        :aria-pressed="board?.id === item.id"
        @click="selected = item.id"
      >
        {{ item.name }}
      </button>
    </div>
    <p v-if="warning">{{ warning }}</p>
    <div class="grid">
      <article class="tool" v-for="(repo, i) in repositories" :key="repo.url">
        <h3>
          <a :href="repo.url" target="_blank" rel="noopener noreferrer">
            {{ i + 1 }} · {{ repo.owner }}/{{ repo.name }}
          </a>
        </h3>
        <p>{{ repo.usage || repo.description }}</p>
        <small>★ {{ repo.stars }}</small>
      </article>
    </div>
    <div role="status" class="end">
      <template v-if="loading">加载中…</template>
      <template v-else-if="error">
        {{ error }}
        <button @click="retry">重试</button>
      </template>
      <template v-else-if="!repositories.length">暂无结果</template>
    </div>
  </div>
</template>
