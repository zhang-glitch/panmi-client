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
  <div class="comparison" :class="{ dual: online && candidate }">
    <template v-if="online || candidate">
      <div class="version-head" aria-hidden="true">
        <span />
        <h3 v-if="online">已发布版本</h3>
        <h3 v-if="candidate">候选版本</h3>
      </div>
      <dl>
        <div
          v-for="(name, key) in labels"
          :key="key"
          class="field-row"
          :class="{ changed: online && candidate && online[key] !== candidate[key] }"
        >
          <dt>{{ name }}</dt>
          <dd v-if="online">
            <small>已发布版本</small>
            {{ online[key] }}
          </dd>
          <dd v-if="candidate">
            <small>候选版本</small>
            {{ candidate[key] }}
            <b v-if="online && online[key] !== candidate[key]">已改</b>
          </dd>
        </div>
      </dl>
    </template>
    <p v-else>稿件内容不可用</p>
  </div>
</template>
<style scoped>
.comparison {
  --columns: 42px minmax(0, 1fr);
  background: var(--bg);
  padding: 12px 16px;
  border-radius: 12px;
  line-height: 1.55;
  min-width: 0;
  font-size: 14px;
}
.dual {
  --columns: 42px repeat(2, minmax(0, 1fr));
}
dl,
dd {
  margin: 0;
}
.version-head,
.field-row {
  display: grid;
  grid-template-columns: var(--columns);
  gap: 14px;
  align-items: baseline;
}
.version-head {
  padding: 0 0 8px;
  border-bottom: var(--edge);
}
.version-head h3 {
  font-size: 14px;
}
.field-row {
  padding: 6px 0;
  overflow-wrap: anywhere;
}
.field-row:first-child {
  margin-top: 4px;
}
dt,
small {
  color: var(--muted);
  font-size: 13px;
}
dd {
  color: var(--ink);
  user-select: text;
}
.changed dd:last-child {
  color: var(--accent);
}
b {
  font-weight: 500;
  margin-left: 7px;
  font-size: 12px;
  white-space: nowrap;
}
small {
  position: absolute;
  clip-path: inset(50%);
  height: 1px;
  width: 1px;
}
@media (max-width: 680px) {
  .comparison {
    padding: 10px 12px;
    font-size: 13px;
  }
  .dual .version-head {
    display: none;
  }
  .dual .field-row {
    display: block;
    margin: 0;
  }
  .dual .field-row + .field-row {
    border-top: var(--edge);
  }
  .dual dt {
    font-weight: 600;
    color: var(--ink);
  }
  .dual small {
    position: static;
    clip-path: none;
    margin-right: 8px;
    font-size: 12px;
  }
  .dual dd {
    margin-top: 3px;
  }
  .field-row {
    gap: 5px;
  }
}
</style>
