<script setup lang="ts">
import { computed } from 'vue'
import type { ReviewItem } from '@/api/admin/review'
import type { ToolInput } from '@/api/tools'
import { useSiteStore } from '@/stores/site'
const props = defineProps<{ entry: ReviewItem }>()
const site = useSiteStore()
const labels = { name: '名称', url: '网址', category: '分类', description: '简介', tags: '标签' }
function describe(item: ToolInput) {
  return {
    ...item,
    category:
      site.config?.tools.categories.find((x) => x.code === item.category)?.label ?? item.category,
    tags: item.tags.join('、') || '无',
  }
}
const online = computed(() => props.entry.approved && describe(props.entry.approved))
const candidate = computed(() => props.entry.candidate && describe(props.entry.candidate))
</script>
<template>
  <div class="comparison">
    <section v-if="online">
      <h3>已发布版本</h3>
      <dl>
        <div v-for="(name, key) in labels" :key="key">
          <dt>{{ name }}</dt>
          <dd>{{ online[key] }}</dd>
        </div>
      </dl>
    </section>
    <section v-if="candidate">
      <h3>候选版本</h3>
      <dl>
        <div v-for="(name, key) in labels" :key="key">
          <dt>
            {{ name }}
            <b v-if="online && online[key] !== candidate[key]">· 已改</b>
          </dt>
          <dd>{{ candidate[key] }}</dd>
        </div>
      </dl>
    </section>
  </div>
</template>
<style scoped>
.comparison {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
section {
  background: var(--bg);
  border-radius: 14px;
  padding: 13px;
  min-width: 0;
  flex: 1 1 200px;
}
dl,
dd {
  margin: 0;
}
dt {
  margin-top: 8px;
  color: var(--muted);
  font-size: 12px;
}
dd {
  overflow-wrap: anywhere;
}
b {
  color: var(--accent);
}
</style>
