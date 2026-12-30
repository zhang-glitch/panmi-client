<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import type { Choice, Choices, Difference } from './merge'

const props = defineProps<{ rows: Difference[]; selected: Choices }>()
const emit = defineEmits<{ close: []; resolve: [choices: Choices] }>()
const dialog = ref<HTMLDialogElement>()
const count = computed(() => Object.keys(props.selected).length)
const versions = { latest: '最新配置', mine: '本页输入' }
function all(choice: Choice) {
  for (const row of props.rows) props.selected[row.id] = choice
}
onMounted(() => dialog.value!.showModal())
</script>
<template>
  <dialog ref="dialog" class="compare" aria-labelledby="compare-title" @cancel.prevent="emit('close')">
    <header>
      <div class="heading">
        <span class="symbol"><AppIcon name="layers" :size="23" /></span>
        <div>
          <h2 id="compare-title">处理版本冲突</h2>
          <span class="progress" aria-live="polite">已选择 {{ count }} / {{ rows.length }} 项</span>
        </div>
        <button class="close" aria-label="稍后处理" @click="emit('close')">
          <AppIcon name="close" :size="20" />
        </button>
      </div>
      <p>只需选择冲突项。其他改动会自动合并。</p>
      <div class="bulk" v-if="rows.length > 1">
        <button @click="all('latest')">全部用最新配置</button>
        <button @click="all('mine')">全部用本页输入</button>
      </div>
      <div class="track" aria-hidden="true">
        <i :style="{ width: (count / rows.length) * 100 + '%' }" />
      </div>
    </header>
    <div class="differences">
      <fieldset v-for="row in rows" :key="row.id" :class="{ compact: rows.length > 2 }">
        <legend>
          <span v-if="row.kind" class="kind" :data-kind="row.kind">{{ row.kind }}</span>
          <span :title="row.context">{{ row.label }}</span>
        </legend>
        <div v-if="row.id === 'keywordWhitelist' && row.kind === '删除'" class="warning">
          清空后，搜索将不再要求命中白名单。请选择要保留的版本。
        </div>
        <div class="original">
          <span>原值</span>
          <span>{{ row.original }} {{ row.unit }}</span>
        </div>
        <div class="choices" :class="{ detailed: row.kind === '排序' || row.kind === '新增' }">
          <label
            v-for="(title, key) in versions"
            :key="key"
            :class="{ chosen: selected[row.id] === key }"
          >
            <input
              type="radio"
              :name="row.id"
              :value="key"
              v-model="selected[row.id]"
              :aria-label="row.label + ' · ' + title"
            />
            <span>{{ title }}</span>
            <strong :class="{ numeric: row.unit }">
              {{ row[key] }}
              <small v-if="row.unit">{{ row.unit }}</small>
            </strong>
          </label>
        </div>
      </fieldset>
    </div>
    <footer>
      <span>应用到草稿，核对后保存</span>
      <button class="quiet" @click="emit('close')">稍后处理</button>
      <button class="primary" :disabled="count !== rows.length" @click="emit('resolve', selected)">
        应用选择
      </button>
    </footer>
  </dialog>
</template>
<style scoped>
.compare {
  width: min(572px, 94vw);
  max-width: none;
  max-height: 90dvh;
  padding: 0;
  margin: auto;
  color: var(--ink);
  background: var(--surface);
  border: var(--edge);
  border-radius: 22px;
  box-shadow: 0 20px 74px #071c3c30;
  overflow: hidden;
  font-size: 14px;
}
.compare[open] {
  display: flex;
  flex-direction: column;
}
header,
footer {
  flex: none;
  padding: 20px 24px;
}
header {
  position: relative;
  background: linear-gradient(120deg, var(--tint), var(--surface));
  border-bottom: var(--edge);
}
.track {
  position: absolute;
  bottom: -1px;
  left: 0;
  width: 100%;
  height: 3px;
}
.track i {
  display: block;
  height: 100%;
  border-radius: 0 4px 4px 0;
  background: var(--accent);
}
@media (prefers-reduced-motion: no-preference) {
  .track i {
    transition: width 0.2s ease-out;
  }
  .choices label {
    transition:
      background-color 0.14s,
      border-color 0.14s,
      box-shadow 0.14s;
  }
}
.heading,
footer,
.bulk {
  display: flex;
  align-items: center;
  gap: var(--action-gap);
}
.symbol {
  color: var(--accent);
  padding: 10px;
  background: var(--surface);
  border: var(--edge);
  border-radius: 14px;
  display: grid;
  place-items: center;
}
.compare h2 {
  font-size: 19px;
  margin: 0;
}
.progress,
.compare p,
footer span,
.original {
  color: var(--secondary);
  font-size: 13px;
  line-height: 1.6;
}
.compare p {
  margin: 12px 0 0;
}
.compare .close {
  margin-left: auto;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  color: var(--secondary);
}
.bulk {
  margin-top: 10px;
  gap: var(--action-tight-gap);
}
.bulk button {
  color: var(--accent);
  font-size: var(--action-font-compact);
  min-height: 36px;
  padding: 0 10px;
  border-radius: 10px;
  background: var(--surface);
  border: var(--edge);
}
@media (hover: hover) and (pointer: fine) {
  .bulk button:hover,
  .compare .close:hover {
    background: var(--weak);
  }
}
.differences {
  overflow: auto;
  overscroll-behavior: contain;
  padding: 0 24px;
  scrollbar-gutter: stable;
}
.compare fieldset {
  display: block;
  border: 0;
  padding: 0 0 18px;
  margin: 18px 0 0;
  min-width: 0;
}
.compare fieldset:not(:last-child) {
  border-bottom: var(--edge);
}
.compare fieldset.compact {
  margin-top: 12px;
  padding-bottom: 12px;
}
.compact .original {
  margin: 3px 0 8px;
}
legend {
  padding: 0;
  font-weight: 650;
  font-size: 15px;
  overflow-wrap: anywhere;
}
.kind {
  display: inline-flex;
  align-items: center;
  vertical-align: 2px;
  padding: 3px 8px;
  margin-right: 5px;
  line-height: 1.5;
  font-size: 12px;
  font-weight: 600;
  border-radius: 7px;
  color: var(--accent);
  background: var(--tint);
}
.kind[data-kind='删除'] {
  color: var(--error);
  background: color-mix(in srgb, var(--error) 10%, transparent);
}
.warning {
  margin: 8px 0;
  padding: 9px 12px;
  border-radius: 10px;
  color: var(--ink);
  background: color-mix(in srgb, var(--error) 8%, transparent);
  border-left: 3px solid var(--error);
  line-height: 1.6;
  font-size: 13px;
}
.kind[data-kind='新增'] {
  color: #08775a;
  background: #def7ef;
}
.kind[data-kind='排序'] {
  color: #6c42bb;
  background: #f0e9ff;
}
:global([data-theme='dark'] .compare .kind[data-kind='新增']) {
  color: #73e6c4;
  background: #113f3d;
}
:global([data-theme='dark'] .compare .kind[data-kind='排序']) {
  color: #ceb7ff;
  background: #342b56;
}
.original {
  display: flex;
  gap: 8px;
  margin: 7px 0 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.original span:first-child {
  flex: none;
}
.choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.compare .choices label {
  margin: 0;
}
.choices label {
  display: grid;
  grid-template-columns: 1fr 16px;
  align-content: start;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  background: var(--bg);
  border: var(--edge);
  padding: 12px 14px;
  border-radius: 14px;
  color: var(--secondary);
  font-size: 13px;
}
@media (hover: hover) and (pointer: fine) {
  .choices label:hover {
    border-color: var(--accent);
    background: var(--tint);
    color: var(--accent);
  }
}
.choices .chosen {
  border-color: var(--accent);
  background: var(--tint);
  color: var(--accent);
  box-shadow: inset 0 0 0 1px var(--accent);
}
.choices label:has(:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}
.choices input {
  grid-column: 2;
  grid-row: 1;
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: var(--accent);
}
.choices strong {
  grid-column: 1/-1;
  min-width: 0;
  font-size: 14px;
  line-height: 1.65;
  font-weight: 500;
  color: var(--ink);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.choices .numeric {
  font-size: 22px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.choices.detailed strong {
  font-variant-numeric: tabular-nums;
  line-height: 1.85;
}
.chosen strong {
  color: var(--accent);
}
.choices small {
  font-size: 12px;
  font-weight: 400;
}
footer {
  border-top: var(--edge);
  padding-block: 15px;
}
footer span {
  margin-right: auto;
}
footer button {
  min-height: 42px;
  padding: 0 16px;
}
@media (max-width: 540px) {
  .compare {
    border-radius: 18px;
    max-height: 93dvh;
  }
  header,
  footer {
    padding: 14px 16px;
  }
  .differences {
    padding: 0 16px;
    scrollbar-gutter: auto;
  }
  .choices {
    gap: 8px;
  }
  .choices label {
    padding: 10px;
    gap: 5px;
  }
  .choices .numeric {
    font-size: 19px;
  }
  .compare fieldset {
    margin-top: 14px;
    padding-bottom: 14px;
  }
  footer {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  footer span {
    grid-column: 1/-1;
    margin: auto;
    font-size: 12px;
  }
  .bulk button {
    flex: 1;
    padding: 0 4px;
    font-size: var(--action-font-small);
  }
}
@media (max-height: 450px) and (min-width: 541px) {
  .compare {
    max-height: 96dvh;
  }
  .choices label {
    gap: 4px;
    padding-block: 7px;
  }
  .warning {
    margin: 5px 0;
    padding-block: 5px;
  }
  .heading {
    gap: 6px;
  }
  .heading > div {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .symbol {
    display: none;
  }
  .bulk {
    margin-top: 3px;
  }
  footer button {
    min-height: 36px;
  }
}
@media (max-height: 680px) {
  header,
  footer {
    padding-block: 9px;
  }
  .compare p {
    display: none;
  }
  .compare fieldset {
    margin-top: 10px;
    padding-bottom: 10px;
  }
  .original {
    margin: 2px 0 6px;
  }
  footer {
    justify-content: flex-end;
  }
}
</style>
