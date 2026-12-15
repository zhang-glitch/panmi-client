<script setup lang="ts">
import { ref } from 'vue'
import { getFavorites, unfavorite } from '@/api/account'
import { errorMessage } from '@/api/http'
import { useRecords } from './useRecords'
import RecordFooter from './RecordFooter.vue'
const { rows, loading, error, cursor, next } = useRecords(getFavorites)
const removing = ref('')
const failure = ref('')
// 服务端确认后再移除，失败时列表顺序和滚动位置均保留。
async function remove(id: string) {
  removing.value = id
  failure.value = ''
  try {
    await unfavorite(id)
    rows.value = rows.value.filter((item) => item.id !== id)
  } catch (e) {
    failure.value = errorMessage(e)
  } finally {
    removing.value = ''
  }
}
</script>
<template>
  <p role="alert" v-if="failure">{{ failure }}</p>
  <div class="grid">
    <article class="tool" v-for="item in rows" :key="item.id">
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
