<script setup lang="ts">
import { ref } from 'vue'
import type { Ranking } from '@/api/github'
import { count, detail, posterLabels } from '@/modules/github/ranking'
defineProps<{ data: Ranking }>()
const failed = ref(new Set<string>())
</script>
<template>
  <ol>
    <li v-for="(repo, i) in data.items" :key="repo.url" class="content-card">
      <a :href="repo.url" target="_blank" rel="noopener noreferrer">
        <strong>{{ i + 1 }}</strong>
        <img
          v-if="repo.avatarUrl && !failed.has(repo.avatarUrl)"
          :src="repo.avatarUrl"
          width="38"
          height="38"
          alt=""
          @error="failed.add(repo.avatarUrl)"
        />
        <b v-else>{{ repo.owner[0].toUpperCase() }}</b>
        <div>
          {{ repo.owner }}/{{ repo.name }}
          <small>{{ detail(repo) }}</small>
        </div>
        <div>
          {{ count(repo, data.mode) }}
          <small>{{ posterLabels(data).column }}</small>
          <small v-if="data.mode === 'trend'">总 {{ repo.stars }}</small>
        </div>
      </a>
    </li>
  </ol>
</template>
<style scoped>
ol {
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}
.content-card small {
  display: flex;
  align-items: center;
  gap: 12px;
  justify-content: space-between;
}
.content-card a {
  display: inline-flex;
  align-items: center;
  font-weight: 600;
  overflow-wrap: anywhere;
  gap: 12px;
}
b,
img {
  display: grid;
  place-items: center;
  border-radius: 50%;
  width: 38px;
  height: 38px;
  flex: none;
  background: var(--tint);
}
div:last-child {
  text-align: right;
  margin-left: auto;
  flex: none;
}
small {
  color: var(--muted);
  font-weight: 400;
}
@media (max-width: 500px) {
  .content-card a {
    gap: 6px;
    font-size: 14px;
  }
}
</style>
