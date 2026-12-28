<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Metric } from '../stats'
const props = defineProps<{ title: string; rows: Metric[] }>()
const page = ref(1)
const heading = ref<HTMLElement>()
const pageSize = 10
const pages = computed(() => Math.ceil(props.rows.length / pageSize))
const visible = computed(() => props.rows.slice((page.value - 1) * pageSize, page.value * pageSize))
watch(
  () => props.rows,
  () => (page.value = 1),
)
function turn(delta: number) {
  page.value += delta
  heading.value?.scrollIntoView({ block: 'start' })
}
</script>
<template>
  <section class="admin-sheet">
    <h2 ref="heading">{{ title }}</h2>
    <p v-if="!rows.length">暂无数据</p>
    <div v-for="row in visible" :key="row.name" class="metric">
      <div class="admin-row">
        <span :title="row.name">{{ row.name }}</span>
        <strong>{{ row.value }}</strong>
      </div>
      <div class="track" aria-hidden="true"><div :style="{ width: row.percent + '%' }" /></div>
      <small v-if="row.detail">{{ row.detail }}</small>
    </div>
    <div class="admin-row pages" v-if="pages > 1">
      <button class="quiet" :disabled="page === 1" @click="turn(-1)">上一页</button>
      <small>{{ page }} / {{ pages }} 页</small>
      <button class="quiet" :disabled="page === pages" @click="turn(1)">下一页</button>
    </div>
  </section>
</template>
<style scoped>
.pages {
  margin-top: 16px;
  justify-content: space-between;
}
.metric {
  margin-top: 13px;
  font-variant-numeric: tabular-nums;
}
.metric span {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.metric .admin-row {
  flex-wrap: nowrap;
}
.track {
  height: 5px;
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
