<script setup lang="ts">
import AppTextarea from '@/components/AppTextarea.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { ref, computed } from 'vue'
import { renderPoster } from '@/modules/github/poster/renderer'
import { download } from '@/modules/github/poster/export'
import type { Sheet } from '@/modules/github/poster/geometry'
import { rankingText, publicLink } from '@/modules/github/ranking'
const props = defineProps<{ data: Sheet }>()
const saving = ref(false)
const manual = ref('')
const message = ref('')
const trend = computed(() => props.data.mode === 'trend')
const web = computed(() => publicLink(props.data.links?.web, trend.value ? 'trend' : 'search'))
const api = computed(() => !trend.value && publicLink(props.data.links?.api, 'api'))
// 每个结果挂载独立操作区。下载固定点击时的模板、条目和文件名。
async function save() {
  const snapshot = props.data
  saving.value = true
  message.value = ''
  try {
    await download(snapshot, await renderPoster(snapshot))
  } catch {
    message.value = '生成失败，请重试或复制文案'
  } finally {
    saving.value = false
  }
}
async function copy() {
  const text = rankingText(props.data)
  manual.value = message.value = ''
  try {
    await navigator.clipboard.writeText(text)
    message.value = '已复制'
  } catch {
    manual.value = text
  }
}
</script>
<template>
  <div class="buttonrow">
    <button class="primary" :disabled="saving || data.partial || !data.items.length" @click="save">
      <BrandLoading compact v-if="saving">正在生成…</BrandLoading>
      <template v-else>保存 PNG</template>
    </button>
    <button class="quiet" :disabled="data.partial || !data.items.length" @click="copy">复制文案</button>
    <div class="source-links">
      <a v-if="web" class="link" :href="web" target="_blank" rel="noopener noreferrer">
        在 GitHub 查看更多
      </a>
      <a v-if="api" class="link" :href="api" target="_blank" rel="noopener noreferrer">查询 API</a>
    </div>
  </div>
  <p role="status" v-if="message">{{ message }}</p>
  <AppTextarea
    v-if="manual"
    aria-label="手动复制文案"
    readonly
    :model-value="manual"
    :rows="6"
    @focus="($event.target as HTMLTextAreaElement).select()"
  />
</template>
<style scoped>
.source-links {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
  font-size: 14px;
  padding-block: 5px;
}
</style>
