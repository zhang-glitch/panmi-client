<script setup lang="ts">
import { watch } from 'vue'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import ToolCard from '@/modules/tools/ToolCard.vue'
import VirtualList from '@/modules/records/VirtualList.vue'
import RecordFooter from '../components/RecordFooter.vue'
import { useFavorites } from '../composables/useFavorites'
const { rows, loading, error, cursor, paged, next, removing, failure, remove, last, restoring, undo } =
  useFavorites()
watch([last, restoring, failure], ([record, busy, error], _, cleanup) => {
  if (!record || busy || error) return
  const timer = setTimeout(() => {
    last.value = undefined
  }, 6000)
  cleanup(() => clearTimeout(timer))
})
</script>
<template>
  <SuccessFeedback v-model="failure" error />
  <VirtualList v-if="rows.length" v-slot="{ batch }" cards :items="rows">
    <ToolCard
      v-for="item in batch"
      :key="item.id"
      :tool="item"
      :saved="removing !== item.id"
      :busy="removing === item.id"
      :disabled="!!removing || restoring"
      @favorite="remove(item.id)"
    />
  </VirtualList>
  <RecordFooter
    icon="heart"
    title="还没有收藏工具"
    :loading
    :error
    :cursor
    :paged
    :empty="!rows.length"
    @next="next"
  >
    <slot><RouterLink class="link" to="/tools">去工具库</RouterLink></slot>
  </RecordFooter>
  <div v-if="last && !failure" role="status" class="undo-favorite">
    <span :title="`已取消收藏「${last.tool.name}」`">已取消收藏「{{ last.tool.name }}」</span>
    <button :disabled="restoring || !!removing" class="link" @click="undo">撤销</button>
  </div>
</template>
<style scoped>
.undo-favorite {
  display: flex;
  gap: 12px;
  align-items: center;
  position: fixed;
  z-index: 2020;
  top: calc(86px + env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  padding: 3px 10px 3px 16px;
  max-width: 90vw;
  width: max-content;
  background: var(--surface);
  border: var(--edge);
  border-radius: 12px;
  box-shadow: 0 6px 24px #142a4920;
  font-size: 14px;
}
.undo-favorite span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.undo-favorite button {
  flex: none;
  min-height: 40px;
  padding-inline: 6px;
  font-weight: 600;
}
.undo-favorite button:enabled:hover {
  color: var(--ink);
}
@media (max-width: 980px), (max-height: 660px) {
  .undo-favorite {
    top: calc(16px + env(safe-area-inset-top));
    font-size: 13px;
  }
}
@media (max-width: 720px) {
  .undo-favorite {
    top: auto;
    bottom: calc(78px + env(safe-area-inset-bottom));
  }
  .undo-favorite button {
    min-height: 44px;
  }
}
</style>
