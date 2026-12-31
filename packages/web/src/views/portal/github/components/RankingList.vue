<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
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
          <span class="repo-heading">
            <span class="repo-name" :title="repo.owner + '/' + repo.name">
              {{ repo.owner }}/{{ repo.name }}
            </span>
            <AppIcon name="jump" class="outbound" :size="14" />
          </span>
          <small class="repo-summary" :title="detail(repo)">{{ detail(repo) }}</small>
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
.repo-heading {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 5px;
}
.outbound {
  flex: none;
  color: var(--action-muted);
}
ol {
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}
.content-card small {
  margin-top: 2px;
}
.content-card div:last-child small {
  display: block;
}
.content-card:focus-within {
  border-color: var(--blue);
}
.content-card a {
  display: grid;
  grid-template-columns: 1.5em 38px minmax(0, 1fr) max-content;
  align-items: center;
  font-weight: 600;
  gap: 12px;
}
li.content-card {
  padding: 0;
}
.content-card a {
  padding: 16px 18px;
  border-radius: inherit;
}
.content-card:nth-child(-n + 3) strong {
  color: var(--accent);
  background: var(--tint);
  border-radius: 8px;
}
.content-card div:last-child {
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}
strong {
  text-align: center;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
b,
img {
  display: grid;
  place-items: center;
  border-radius: 50%;
  width: 38px;
  height: 38px;
  background: var(--tint);
}
div:last-child {
  text-align: right;
  white-space: nowrap;
}
small {
  color: var(--muted);
  font-weight: 400;
}
@media (max-width: 500px) {
  .content-card a {
    padding: 14px 12px;
    grid-template-columns: 1.5em 32px minmax(0, 1fr);
    gap: 2px 8px;
    font-size: 14px;
  }
  b,
  img {
    width: 32px;
    height: 32px;
  }
  /* 仓库名与序号、头像共用首行，简介单独占下一行。 */
  .content-card a > div:first-of-type {
    display: contents;
  }
  .content-card a > div:first-of-type small {
    grid-column: 3;
    margin-top: 0;
  }
  strong {
    line-height: 32px;
  }
  div:last-child {
    grid-column: 3;
    margin-top: 2px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 6px;
    text-align: left;
    color: var(--accent);
  }
  div:last-child small {
    margin: 0;
  }
}
@media (max-width: 720px) {
  ol {
    background: var(--surface);
    border-radius: 16px;
    padding: 0 12px;
    gap: 0;
  }
  li.content-card {
    border: 0;
    box-shadow: none;
    border-radius: 0;
  }
  li.content-card:first-child {
    border-top: 1px solid transparent;
  }
  li + li.content-card {
    border-top: var(--edge);
  }
  li.content-card a {
    padding: 12px 0;
    overflow-wrap: anywhere;
  }
  .outbound {
    display: none;
  }
  .content-card small {
    font-size: 13px;
    line-height: 1.55;
  }
}
</style>
