<script setup lang="ts">
import RecordFooter from '../components/RecordFooter.vue'
import { useFavorites } from '../composables/useFavorites'
const { rows, loading, error, cursor, next, removing, failure, remove } = useFavorites()
</script>
<template>
  <p role="alert" v-if="failure">{{ failure }}</p>
  <div class="grid">
    <article class="content-card" v-for="item in rows" :key="item.id">
      <h3>
        <a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.name }}</a>
      </h3>
      <p>{{ item.description }}</p>
      <button class="quiet" :disabled="!!removing" @click="remove(item.id)">取消收藏</button>
    </article>
  </div>
  <RecordFooter :loading :error :cursor :empty="!rows.length" @next="next">
    还没有收藏工具
    <RouterLink class="link" to="/tools">去工具库</RouterLink>
  </RecordFooter>
</template>

<style scoped src="@/modules/tools/tool-card.css"></style>
