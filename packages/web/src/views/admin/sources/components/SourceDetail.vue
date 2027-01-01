<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AppInput from '@/components/AppInput.vue'
import ActionButton from '@/components/ActionButton.vue'
import { useFormError } from '@/modules/admin/useFormError'
import { useAction } from '@/modules/admin/useAction'
import { probeSource, type Probe, type SourceType } from '@/api/admin/sources'
import { rate } from '../../stats/quality'
import { statusText, timeText, type Report } from '../composables/useHealth'
const props = defineProps<{
  kind: SourceType
  id: string
  stats: Report
  days: string[]
  disabledReason: string
}>()
const selected = ref('')
const keyword = ref('')
const result = ref<Probe>()
const { busy, error, run } = useAction()
const panel = ref<HTMLElement>()
useFormError(() => error.value, panel)
const live = computed(() => props.stats.live)
const trend = computed(() =>
  props.days.map((date) => {
    const row = props.stats.byDay?.get(date)
    return {
      date,
      row,
      label:
        date +
        ' · ' +
        (row
          ? '可用度 ' +
            rate(row.successes, row.attempts) +
            ' · 成功 ' +
            row.successes +
            '/' +
            row.attempts +
            ' · 超时 ' +
            row.timeouts +
            ' · 失败 ' +
            row.failures
          : '无调用样本'),
    }
  }),
)
const point = computed(() => trend.value.find((d) => d.date === selected.value) ?? trend.value.at(-1))
const hints = {
  ok: '已收到候选，最终展示还会经过网盘筛选和去重。',
  empty: '请求成功，未找到含分享链接的条目。可换一个关键词再试。',
  failed: '来源执行失败，请检查来源访问状态和已保存的参数。',
  timeout: '未在搜索窗口内完成，请稍后再试。',
}
watch(keyword, () => {
  result.value = undefined
  error.value = ''
})
function test() {
  result.value = undefined
  return run(async (signal) => {
    result.value = await probeSource(props.kind, props.id, keyword.value, signal)
  })
}
</script>
<template>
  <section class="diagnosis" ref="panel">
    <div>
      <h4>
        主搜记录
        <span>北京时间</span>
      </h4>
      <p v-if="live?.lastAt">
        最近一次 {{ timeText(live.lastAt) }} · {{ statusText[live.lastStatus] }} ·
        <span class="duration">{{ live.lastDurationMs }} ms</span>
      </p>
      <p v-if="live?.consecutiveFailures">
        连续异常 {{ live.consecutiveFailures }} 次 · 已跳过 {{ live.skipped }} 次
      </p>
      <p v-if="live?.circuit === 'open'">
        自动冷却，{{ timeText(live.retryAt!) }} 后由下一次主搜试探恢复。
      </p>
      <p v-else-if="live?.circuit === 'half_open'">正在试探恢复，成功响应后恢复调用。</p>
      <p v-else-if="live && (live.lastStatus === 'timeout' || live.lastStatus === 'failed')">
        {{ hints[live.lastStatus] }}
      </p>
      <p v-if="stats.attempts">
        有结果 {{ stats.successes - stats.empty }} 次 · 空结果 {{ stats.empty }} 次（占成功
        {{ stats.emptyRate }}）
      </p>
      <template v-if="trend.length > 1">
        <div class="trend" aria-label="每日可用度">
          <button
            v-for="d in trend"
            :key="d.date"
            :title="d.label"
            :aria-label="d.label"
            :aria-pressed="point === d"
            @focus="selected = d.date"
            @mouseenter="selected = d.date"
            @click="selected = d.date"
          >
            <i :class="{ sample: !!d.row }">
              <b v-if="d.row" :style="{ height: rate(d.row.successes, d.row.attempts) }" />
            </i>
          </button>
        </div>
        <div class="scale">
          <span>{{ days[0].slice(5) }}</span>
          <span>可用度 · 灰色为无样本</span>
          <span>{{ days.at(-1)!.slice(5) }}</span>
        </div>
      </template>
      <p v-if="point">{{ point.label }}</p>
    </div>
    <div>
      <h4>
        单源试搜
        <span>仅使用已保存的配置</span>
      </h4>
      <p v-if="disabledReason">{{ disabledReason }}</p>
      <form v-else @submit.prevent="test">
        <div>
          <AppInput
            v-model.trim="keyword"
            aria-label="试搜关键词"
            placeholder="试搜关键词"
            maxlength="50"
            required
            :disabled="busy"
          />
        </div>
        <ActionButton class="primary" :busy :disabled="!keyword">开始试搜</ActionButton>
      </form>
      <div v-if="result" role="status">
        <strong>
          {{ statusText[result.status] }} · {{ result.count }} 条候选 · {{ result.durationMs }} ms
        </strong>
        <p>{{ hints[result.status] }}</p>
        <ol v-if="result.titles.length">
          <li v-for="(title, i) in result.titles" :key="i">
            <span :title="title">{{ title }}</span>
          </li>
        </ol>
      </div>
      <p v-else>仅请求该来源，最多预览 3 个标题。不会启用来源、扣分或计入主搜统计。</p>
    </div>
  </section>
</template>
<style scoped>
.diagnosis {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 18px;
  background: var(--surface);
  border: var(--edge);
  padding: 14px 16px;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.diagnosis > div {
  min-width: 0;
}
.duration {
  white-space: nowrap;
}
h4 {
  color: var(--ink);
  font-size: 15px;
  margin: 0 0 8px;
}
h4 span {
  margin-left: 6px;
  font-size: 12px;
  font-weight: 400;
  color: var(--muted);
}
p {
  margin: 4px 0;
  color: var(--secondary);
}
form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
  margin: 8px 0;
}
form .primary {
  align-self: start;
  min-height: var(--control-height);
  padding: 0 12px;
  white-space: nowrap;
}
.trend {
  display: flex;
  margin-top: 10px;
}
.trend button {
  padding: 3px 1px;
  flex: 1;
  display: flex;
  justify-content: center;
  min-width: 0;
  border-radius: 3px;
}
.trend i {
  display: flex;
  flex: 1 1 0;
  align-items: end;
  background: var(--line);
  width: 100%;
  max-width: 42px;
  border-radius: 4px;
  height: 43px;
  overflow: hidden;
}
.trend i.sample {
  background: color-mix(in srgb, var(--error) 26%, var(--surface));
}
.trend b {
  background: var(--accent);
  width: 100%;
}
.trend button[aria-pressed='true'] {
  box-shadow: 0 2px var(--accent);
}
.scale {
  display: flex;
  justify-content: space-between;
  gap: 4px;
  margin-top: 6px;
  font-size: 11px;
  color: var(--muted);
}
ol {
  margin: 4px 0;
  padding-left: 18px;
}
li span {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
}
@media (max-width: 850px) {
  .diagnosis {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    padding: 12px;
  }
  .diagnosis > div + div {
    border-top: var(--edge);
    padding-top: 10px;
  }
}
@media (max-width: 720px) {
  .diagnosis > div:last-child {
    grid-row: 1;
    border-top: none;
    padding-top: 0;
    border-bottom: var(--edge);
    padding-bottom: 8px;
  }
  .diagnosis form .primary {
    min-height: 44px;
  }
}
</style>
