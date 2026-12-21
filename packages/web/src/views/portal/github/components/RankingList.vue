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
  display: block;
  margin-top: 2px;
}
.content-card:focus-within,
.content-card:hover {
  border-color: var(--blue);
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
  .content-card {
    padding: 14px 12px;
  }
  .content-card a {
    display: grid;
    grid-template-columns: 2ch 32px minmax(0, 1fr);
    gap: 8px;
    font-size: 14px;
  }
  b,
  img {
    width: 32px;
    height: 32px;
  }
  strong,
  b,
  img {
    align-self: start;
  }
  strong {
    line-height: 32px;
    text-align: center;
  }
  div:last-child {
    grid-column: 3;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 6px;
    margin-left: 0;
    text-align: left;
    color: var(--accent);
  }
  div:last-child small {
    margin: 0;
  }
}
</style>
