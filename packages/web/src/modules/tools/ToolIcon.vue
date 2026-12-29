<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import type { Tool } from '@/api/tools'
import { categoryIcon } from './categoryIcon'

const props = defineProps<{ tool: Pick<Tool, 'name' | 'category' | 'iconUrl'> }>()
const icon = computed(() => categoryIcon(props.tool.category))
// 同一分类下优先按用途区分图标，不向第三方发起 favicon 请求。
const glyph = computed(() => {
  const name = props.tool.name
  if (/图片|照片|修复|截图|图像|画室|封面/.test(name)) return 'poster'
  if (/翻译|译文|双语/.test(name)) return 'translate'
  if (/语音|录音|音频|播客|听力/.test(name)) return 'wave'
  if (/时间|时钟|计时|时区|定时/.test(name)) return 'historyRank'
  if (/日历|日程|日期|排班/.test(name)) return 'calendar'
  if (/文档|PDF|文件|阅读|简历/i.test(name)) return 'file'
  if (/笔记|手账|批注|编辑/.test(name)) return 'edit'
  if (/清单|任务|代办|待办/.test(name)) return 'list'
  if (/代码|JSON|SQL|HTML/i.test(name)) return 'code'
  if (/配色|取色|拾色|渐变/.test(name)) return 'palette'
  if (/图表|趋势|看板/.test(name)) return 'trend'
  if (/预览|原型|浏览器|页面/.test(name)) return 'site'
  if (/依赖|合并|归档|分组/.test(name)) return 'layers'
  return icon.value
})
const failedIcon = ref('')
</script>

<template>
  <img
    v-if="tool.iconUrl && failedIcon !== tool.iconUrl"
    class="tool-icon"
    :src="tool.iconUrl"
    loading="lazy"
    decoding="async"
    alt=""
    referrerpolicy="no-referrer"
    @error="failedIcon = tool.iconUrl"
  />
  <span v-else class="tool-icon" :data-kind="icon" :data-glyph="glyph" aria-hidden="true">
    <AppIcon v-if="glyph" :name="glyph" :size="22" />
    <b v-else>{{ Array.from(tool.name)[0]?.toUpperCase() }}</b>
  </span>
</template>

<style scoped>
.tool-icon {
  width: var(--icon-size, 44px);
  height: var(--icon-size, 44px);
  flex: none;
  display: grid;
  place-items: center;
  object-fit: contain;
  border-radius: 28%;
  font-size: 19px;
}
span.tool-icon {
  --tone: #3268cb;
  color: white;
  background: linear-gradient(145deg, color-mix(in srgb, var(--tone), white 22%), var(--tone) 72%);
  box-shadow:
    inset 0 1px 1px #ffffff38,
    inset 0 -2px 4px #0d1a5414;
}
.tool-icon:is([data-glyph='edit'], [data-glyph='layers'], [data-glyph='spark']) {
  --tone: #7953cf;
}
.tool-icon:is(
  [data-glyph='list'],
  [data-glyph='poster'],
  [data-glyph='feedback'],
  [data-glyph='search']
) {
  --tone: #10857f;
}
.tool-icon:is(
  [data-glyph='play'],
  [data-glyph='palette'],
  [data-glyph='calendar'],
  [data-glyph='historyRank']
) {
  --tone: #cf602e;
}
.tool-icon:is([data-glyph='wave'], [data-glyph='trend']) {
  --tone: #c04475;
}
.tool-icon:is([data-glyph='code'], [data-glyph='site']) {
  --tone: #314366;
}
</style>
