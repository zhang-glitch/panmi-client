<script setup lang="ts">
import { watch } from 'vue'
import ActionButton from '@/components/ActionButton.vue'
import ToolCard from '@/modules/tools/ToolCard.vue'
import RecordFooter from '../components/RecordFooter.vue'
import { useFavorites } from '../composables/useFavorites'
const { rows, loading, error, cursor, next, removing, failure, remove, last, restoring, undo } =
  useFavorites()
watch([last, restoring], ([record, busy], _, cleanup) => {
  if (!record || busy) return
  const timer = setTimeout(() => {
    last.value = undefined
  }, 6000)
  cleanup(() => clearTimeout(timer))
})
</script>
<template>
  <p role="alert" v-if="failure">{{ failure }}</p>
  <div v-if="rows.length" class="grid">
    <ToolCard
      v-for="item in rows"
      :key="item.id"
      :tool="item"
      saved
      :busy="removing === item.id"
      :disabled="!!removing || restoring"
      @favorite="remove(item.id)"
    />
  </div>
  <RecordFooter
    icon="heart"
    title="还没有收藏工具"
    :loading
    :error
    :cursor
    :empty="!rows.length"
    @next="next"
  >
    <slot><RouterLink class="link" to="/tools">去工具库</RouterLink></slot>
  </RecordFooter>
  <div v-if="last" role="status" class="undo-favorite">
    <span>已取消收藏「{{ last.tool.name }}」</span>
    <ActionButton :busy="restoring" :disabled="!!removing" class="link" @click="undo">撤销</ActionButton>
  </div>
</template>
<style scoped>
.undo-favorite {
  display: flex;
  gap: 12px;
  align-items: center;
  position: fixed;
  z-index: 2020;
  bottom: calc(26px + env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  padding: 6px 14px 6px 18px;
  max-width: 90vw;
  width: max-content;
  background: var(--surface);
  border: var(--edge);
  border-radius: 14px;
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
}
@media (max-width: 980px) {
  .undo-favorite {
    bottom: calc(84px + env(safe-area-inset-bottom));
  }
}
</style>
