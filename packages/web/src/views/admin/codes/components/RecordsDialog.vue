<script setup lang="ts">
import { records } from '@/api/admin/codes'
import { useRecords } from '@/modules/records/useRecords'
import PageStatus from '@/modules/admin/PageStatus.vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
const props = defineProps<{ id: string }>()
defineEmits<{ close: [] }>()
const { rows, loading, error, cursor, next } = useRecords(records(props.id))
</script>
<template>
  <FormDialog title="领取记录" @close="$emit('close')">
    <p v-for="(row, i) in rows" :key="i">
      {{ row.nickname }} · {{ row.userId }} · +{{ row.points }}
      <small>{{ row.createdAt }}</small>
    </p>
    <PageStatus :loading :error :cursor :empty="!rows.length" @next="next" />
  </FormDialog>
</template>
