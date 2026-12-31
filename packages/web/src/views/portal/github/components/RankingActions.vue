<script setup lang="ts">
import ActionButton from '@/components/ActionButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import CopyIcon from '@/components/CopyIcon.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import { useCopy } from '@/components/useCopy'
import { ref, computed, watch } from 'vue'
import { renderPoster } from '@/modules/github/poster/renderer'
import { download } from '@/modules/github/poster/export'
import type { Sheet } from '@/modules/github/poster/geometry'
import { posterLabels, rankingText, publicLink } from '@/modules/github/ranking'
const props = defineProps<{
  data: Sheet
  canvas?: (sheet: Sheet) => HTMLCanvasElement | null | undefined
}>()
const saving = ref(false)

const error = ref('')
const { copied, manual, copy: copyText, reset } = useCopy()
watch(() => props.data, reset)
const trend = computed(() => props.data.mode === 'trend')
const web = computed(() => publicLink(props.data.links?.web, trend.value ? 'trend' : 'search'))
const api = computed(() => !trend.value && publicLink(props.data.links?.api, 'api'))
// 每个结果挂载独立操作区。下载固定点击时的模板、条目和文件名。
async function save() {
  const snapshot = props.data
  saving.value = true
  error.value = ''
  try {
    await download(snapshot, props.canvas?.(snapshot) ?? (await renderPoster(snapshot)))
  } catch {
    error.value = '生成失败，请重试或复制文案'
  } finally {
    saving.value = false
  }
}
function copy() {
  error.value = ''
  return copyText(rankingText(props.data))
}
const clock = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  dateStyle: 'medium',
  timeStyle: 'short',
  hour12: false,
})
const source = computed(() => (trend.value ? 'GitHub Trending' : 'GitHub Search'))
const method = computed(() => {
  if (trend.value) return '按来源原序'
  if (props.data.mode === 'active') return '按推送时间筛选'
  return props.data.period === 'all' ? '全部时间' : '按创建时间筛选'
})
const labels = computed(() => posterLabels(props.data))
</script>
<template>
  <div class="exports">
    <ActionButton
      class="primary"
      :busy="saving"
      :disabled="data.partial || !data.items.length"
      @click="save"
    >
      <AppIcon name="download" :size="17" />
      保存 PNG
    </ActionButton>
    <button
      class="quiet"
      :aria-label="copied ? '复制文案，已复制' : '复制文案'"
      :disabled="data.partial || !data.items.length"
      @click="copy"
    >
      <CopyIcon :copied="!!copied" :size="16" />
      复制文案
    </button>
  </div>
  <p role="alert" v-if="error">{{ error }}</p>
  <AppTextarea
    v-if="manual"
    aria-label="手动复制文案"
    readonly
    :model-value="manual"
    :rows="6"
    @focus="($event.target as HTMLTextAreaElement).select()"
  />
  <details class="source">
    <summary>
      <AppIcon name="info" :size="16" />
      数据来源与统计口径
      <AppIcon name="down" :size="16" />
    </summary>
    <dl>
      <dt>来源</dt>
      <dd>{{ source }}</dd>
      <dt>统计</dt>
      <dd>{{ method }} · {{ labels.column }}</dd>
      <dt>日期</dt>
      <dd>{{ labels.date }}</dd>
      <dt>获取于</dt>
      <dd>{{ clock.format(new Date(data.fetchedAt)) }}（北京时间）</dd>
    </dl>
    <div class="source-links" v-if="web || api">
      <a v-if="web" class="link" :href="web" target="_blank" rel="noopener noreferrer">
        在 GitHub 查看更多
        <AppIcon name="jump" :size="13" />
      </a>
      <a v-if="api" class="link" :href="api" target="_blank" rel="noopener noreferrer">
        查询 API
        <AppIcon name="jump" :size="13" />
      </a>
    </div>
  </details>
</template>
<style scoped>
.exports {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--action-gap);
}
.exports button {
  padding: 0 6px;
  min-height: 44px;
  border-radius: 10px;
}
.source {
  border-top: var(--edge);
  font-size: 13px;
  color: var(--muted);
  margin-bottom: -10px;
  padding-top: 6px;
}
summary,
.source-links,
.source-links a {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: max(40px, var(--action-height));
}
summary {
  list-style: none;
}
summary::-webkit-details-marker {
  display: none;
}
summary:hover {
  color: var(--accent);
}
summary svg:last-child {
  margin-left: auto;
}
details[open] summary svg:last-child {
  transform: rotate(180deg);
}
dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 14px;
  margin: 6px 0;
}
dd {
  margin: 0;
  color: var(--secondary);
  overflow-wrap: anywhere;
}
.source-links {
  flex-wrap: wrap;
  gap: 0 var(--action-link-gap);
}
.source-links a {
  gap: 4px;
}
.source-links a:hover {
  color: var(--ink);
}
@media (max-width: 900px) {
  .source {
    padding-top: 0;
    margin-bottom: -6px;
  }
}
@media (max-width: 720px) {
  .exports {
    padding-block: 4px;
  }
  .exports button {
    position: relative;
    min-height: 36px;
    font-size: 13px;
    border-radius: 9px;
  }
  .exports button::after {
    content: '';
    position: absolute;
    inset: -4px 0;
  }
  summary,
  .source-links a {
    min-height: 44px;
  }
}
</style>
