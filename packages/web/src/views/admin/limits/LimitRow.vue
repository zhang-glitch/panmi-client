<script setup lang="ts">
import { computed, useId } from 'vue'
import type { Limit, LimitRoute } from '@/api/admin/config'
import AppIcon from '@/components/AppIcon.vue'
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
const props = defineProps<{
  row: LimitRoute
  total?: Limit
  item?: Limit
  recovery?: boolean
  locked?: boolean
}>()
const cap = computed(() => (props.recovery ? { ...props.total!, guest: 60 } : props.total))
const emit = defineEmits<{ edit: [id: string, item?: Limit] }>()
const current = computed(() => props.item ?? props.row)
function invalid(value: number) {
  return !Number.isInteger(value) || value < 1 || value > 10000
}
const errorId = useId()
const subjects = { guest: '游客 IP', user: '普通用户 ID' }
const parts = computed(() => props.row.id.split('#')[0].split(' '))
function edit(key: keyof Limit, event: Event) {
  const input = event.target as HTMLInputElement
  const { guest, user } = current.value
  const next = { guest, user, [key]: input.valueAsNumber }
  if (next.guest === props.row.guest && next.user === props.row.user) reset()
  else emit('edit', props.row.id, next)
}
function reset() {
  emit('edit', props.row.id)
}
</script>
<template>
  <div class="limit-row" :class="{ overall: !total }">
    <div class="description">
      <div v-if="!total" class="shield"><AppIcon name="shield" :size="25" /></div>
      <div>
        <div v-if="!total" class="guided-heading">
          <strong>{{ row.name }}</strong>
          <ConfigHelp topic="limits" term="游客 IP 与普通用户 ID" />
        </div>
        <strong v-else>{{ row.name }}</strong>
        <div v-if="total" class="path">
          <span :class="parts[0]">{{ parts[0] }}</span>
          <code>{{ parts[1] }}</code>
        </div>
        <p v-else>总额度和接口额度仅限制游客、普通用户。管理员和超级管理员登录后免限流。</p>
        <p v-if="row.note">{{ row.note }}</p>
      </div>
    </div>
    <label v-for="(label, key) in subjects" :key="key" class="quota">
      <span class="identity">{{ label }}</span>
      <span class="input-box" :class="{ edited: current[key] !== row[key] }">
        <input
          type="number"
          :readonly="locked"
          min="1"
          max="10000"
          required
          inputmode="numeric"
          :aria-label="row.name + ' · ' + label"
          :value="Number.isFinite(current[key]) ? current[key] : ''"
          :aria-invalid="invalid(current[key])"
          :aria-describedby="invalid(current[key]) ? errorId + key : undefined"
          @input="edit(key, $event)"
        />
        <span>次/分</span>
      </span>
      <small class="input-problem" :id="errorId + key" v-if="invalid(current[key])">
        限 1–10000 的整数
      </small>
      <small class="capped" v-else-if="cap && current[key] > cap[key]">实际最多 {{ cap[key] }}</small>
    </label>
    <div class="limit-actions">
      <button
        class="row-action"
        v-if="item"
        :disabled="locked"
        @click="reset"
        :aria-label="'恢复默认 · ' + row.name"
      >
        恢复默认
      </button>
    </div>
  </div>
</template>
<style scoped>
.limit-row {
  --quota-gap: 5px;
  --identity-height: 18px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 142px 142px 88px;
  align-items: center;
  gap: 14px;
  padding: 10px 12px;
  border-bottom: var(--edge);
}
.limit-row:last-child {
  border-bottom: 0;
}
@media (hover: hover) and (pointer: fine) {
  .limit-row:not(.overall):hover {
    background: color-mix(in srgb, var(--tint) 33%, transparent);
  }
}
.overall {
  padding-block: 14px;
  border: 1px solid color-mix(in srgb, var(--accent) 15%, var(--line));
  background: linear-gradient(110deg, var(--tint), var(--surface));
  border-radius: 14px;
}
.description,
.path,
.input-box {
  display: flex;
  align-items: center;
  gap: 8px;
}
.description {
  gap: 14px;
  min-width: 0;
}
.description > div:last-child {
  min-width: 0;
}
.shield {
  width: 44px;
  height: 44px;
  flex: none;
  display: grid;
  place-items: center;
  color: var(--accent);
  background: var(--surface);
  border-radius: 13px;
}
strong {
  font-size: 15px;
  font-weight: 600;
}
.overall .guided-heading > strong {
  font-size: 17px;
  max-width: none;
}
.path,
p,
small,
.identity {
  font-size: 12px;
  color: var(--muted);
}
.path,
p {
  margin: 5px 0 0;
  line-height: 1.5;
}
.path code {
  min-width: 0;
  font:
    12px/1.5 Consolas,
    monospace;
}
.path span {
  flex: none;
  padding: 1px 5px;
  background: var(--tint);
  border-radius: 5px;
  font:
    600 11px/1.6 Consolas,
    monospace;
  color: var(--accent);
}
.path .GET {
  background: light-dark(#e6f6f0, #123631);
  color: light-dark(#14745c, #64cfb2);
}
.path .DELETE {
  background: color-mix(in srgb, var(--error) 10%, transparent);
  color: var(--error);
}
.path .PUT {
  background: light-dark(#fff4db, #3e3020);
  color: light-dark(#95620c, #f6c277);
}
.limit-row label.quota {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--quota-gap);
  min-width: 0;
}
.limit-row:not(.overall) .identity {
  display: none;
}
.limit-row:has(small) label.quota {
  align-self: start;
}
.input-box {
  gap: 3px;
  position: relative;
  color: var(--muted);
  white-space: nowrap;
  font-size: 12px;
}
.input-box span {
  position: absolute;
  right: 11px;
  pointer-events: none;
}
.input-box input {
  appearance: textfield;
  width: 100%;
  min-width: 0;
  height: var(--control-height);
  border: 1px solid var(--field-border);
  background: var(--surface);
  color: var(--ink);
  border-radius: var(--control-radius);
  font-family: inherit;
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding: 0 48px 0 12px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}
input::-webkit-inner-spin-button,
input::-webkit-outer-spin-button {
  -webkit-appearance: none;
}
.input-box.edited input {
  color: var(--accent);
  border-color: color-mix(in srgb, var(--accent) 50%, var(--line));
}
.input-box input:focus {
  outline: 0;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--tint);
}
.input-box input[aria-invalid='true'] {
  border-color: var(--error);
}
.capped {
  color: var(--accent);
}
.limit-actions {
  --row-padding: 5px;
  justify-self: center;
}
@media (min-width: 721px) {
  .identity {
    text-align: center;
    line-height: var(--identity-height);
  }
  .overall .limit-actions {
    /* 与带有标题的额度输入框居中对齐。 */
    margin-top: calc(var(--identity-height) + var(--quota-gap));
  }
  .limit-row:has(small) .limit-actions:not(:empty) {
    align-self: start;
    display: grid;
    align-items: center;
    min-height: var(--control-height);
  }
}
@media (max-width: 900px) {
  .limit-row {
    grid-template-columns: minmax(0, 1fr) 121px 121px 76px;
    gap: 12px;
  }
  .shield {
    display: none;
  }
}
@media (max-width: 720px) {
  .limit-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    padding: 12px 0;
  }
  .overall {
    padding: 12px;
  }
  .description {
    grid-column: 1/-1;
    grid-row: 1;
    display: block;
  }
  strong {
    display: inline-block;
  }
  .limit-row:has(.limit-actions button) .description > div > strong {
    max-width: calc(100% - 78px);
  }
  .limit-actions {
    justify-self: end;
    position: relative;
    grid-column: 2;
    grid-row: 1;
    align-self: start;
  }
  .limit-actions button {
    margin-block: -10px;
  }
  .overall:has(.limit-actions button) .guided-heading {
    max-width: calc(100% - 78px);
    flex-wrap: wrap;
  }
  .limit-row:not(.overall) .identity {
    display: block;
  }
  .input-box input {
    padding-left: 9px;
    padding-right: 42px;
  }
  .overall .input-box input {
    padding-right: 35px;
    padding-left: 7px;
  }
  .overall .input-box span {
    font-size: 11px;
    right: 5px;
  }
  .input-box span {
    right: 8px;
  }
}
</style>
