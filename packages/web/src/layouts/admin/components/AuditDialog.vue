<script setup lang="ts">
import AppSelect from '@/components/AppSelect.vue'
import { ref } from 'vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import { audit } from '@/api/admin/config'
import { useRecords } from '@/modules/records/useRecords'
import PageStatus from '@/modules/admin/PageStatus.vue'
defineEmits<{ close: [] }>()
const key = ref('')
const { rows, reset, error, loading, cursor, next } = useRecords((cursor, signal) =>
  audit(cursor, signal, key.value),
)
</script>
<template>
  <FormDialog title="改动记录" @close="$emit('close')">
    <AppSelect
      v-model="key"
      aria-label="记录类型"
      @change="reset"
      :options="{
        '': '全部',
        search_config: '来源与搜索',
        tool_config: '工具与榜单',
        points_config: '积分规则',
        site_config: '站点内容',
      }"
    />
    <details v-for="row in rows" :key="row.id">
      <summary>{{ row.createdAt }} · {{ row.adminId }} · {{ row.action }}</summary>
      <p>{{ row.reason }}</p>
      改动前
      <pre>{{ row.before }}</pre>
      改动后
      <pre>{{ row.after }}</pre>
    </details>
    <PageStatus :empty="!rows.length" :loading :error :cursor @next="next" />
  </FormDialog>
</template>
