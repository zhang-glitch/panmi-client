<script setup lang="ts">
import { formatDateTime } from '@/utils/format'
import { records } from '@/api/admin/codes'
import { useRecords } from '@/modules/records/useRecords'
import PageStatus from '@/modules/admin/PageStatus.vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
const props = defineProps<{ id: string }>()
defineEmits<{ close: [] }>()
const { rows, loading, error, cursor, paged, next } = useRecords(records(props.id))
</script>
<template>
  <FormDialog title="领取记录" @close="$emit('close')">
    <div v-for="(row, i) in rows" :key="i" class="redemption">
      <div>
        <strong :title="row.nickname">{{ row.nickname }}</strong>
        <small :title="`用户 ID · ${row.userId}`">用户 ID · {{ row.userId }}</small>
      </div>
      <div>
        <b>+{{ row.points }} 积分</b>
        <small v-if="row.createdAt">{{ formatDateTime(row.createdAt) }}</small>
      </div>
    </div>
    <PageStatus :loading :error :cursor :paged :empty="!rows.length" @next="next" />
  </FormDialog>
</template>
<style scoped>
.redemption {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  font-size: 14px;
  padding-bottom: 10px;
}
.redemption + .redemption {
  border-top: var(--edge);
  padding-top: 10px;
  margin-top: 0;
}
.redemption > div:first-child > * {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.redemption div + div {
  text-align: right;
}
.redemption small {
  display: block;
  margin-top: 3px;
  color: var(--muted);
  font-size: 12px;
}
.redemption b {
  color: var(--accent);
}
</style>
