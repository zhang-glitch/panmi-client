<script setup lang="ts">
import type { Metric } from '../stats'
defineProps<{ title: string; rows: Metric[] }>()
</script>
<template>
  <section class="admin-sheet">
    <h2>{{ title }}</h2>
    <p v-if="!rows.length">暂无数据</p>
    <div v-for="row in rows" :key="row.name" class="metric">
      <div class="admin-row">
        <span>{{ row.name }}</span>
        <strong>{{ row.value }}</strong>
      </div>
      <div class="track" aria-hidden="true"><div :style="{ width: row.percent + '%' }" /></div>
      <small v-if="row.detail">{{ row.detail }}</small>
    </div>
  </section>
</template>
<style scoped>
.metric {
  margin-top: 18px;
  font-variant-numeric: tabular-nums;
}
.track {
  height: 8px;
  border-radius: 8px;
  background: var(--weak);
  margin: 7px 0;
  overflow: hidden;
}
.track div {
  background: linear-gradient(100deg, #4176fa, #27c6b6);
  height: 100%;
  border-radius: inherit;
}
</style>
