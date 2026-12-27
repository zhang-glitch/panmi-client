<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import FormDialog from './FormDialog.vue'
import { guides } from './guides'
const props = defineProps<{ topic: keyof typeof guides; label?: string; term?: string }>()
const guide = computed(() => guides[props.topic])
// 从具体配置旁进入时将对应解释置顶，用户不用在长列表中寻找字段。
const terms = computed(() =>
  [...guide.value.terms].sort(([a], [b]) => Number(b === props.term) - Number(a === props.term)),
)
const open = ref(false)
</script>
<template>
  <button
    type="button"
    class="config-help"
    aria-haspopup="dialog"
    :aria-label="(term || guide.title) + '说明'"
    :title="(term || guide.title) + '说明'"
    @click="open = true"
  >
    <AppIcon name="info" :size="17" />
    <span v-if="label">{{ label }}</span>
  </button>
  <FormDialog v-if="open" :title="guide.title + '说明'" class="config-guide" @close="open = false">
    <figure>
      <div class="diagram">
        <template v-for="([icon, step], index) in guide.diagram" :key="step">
          <AppIcon v-if="index" name="arrow" :size="16" />
          <div>
            <i><AppIcon :name="icon" :size="21" /></i>
            {{ step }}
          </div>
        </template>
      </div>
      <figcaption>{{ guide.example }}</figcaption>
    </figure>
    <div class="guide-terms">
      <details v-for="([name, explanation], i) in terms" :key="name" :open="i === 0">
        <summary>
          {{ name }}
          <AppIcon name="down" :size="16" />
        </summary>
        <p>{{ explanation }}</p>
      </details>
    </div>
  </FormDialog>
</template>
<style scoped>
button.config-help {
  display: inline-flex;
  vertical-align: middle;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 32px;
  min-width: 32px;
  color: var(--accent);
  font-weight: 500;
  font-size: 13px;
  line-height: 1.3;
  border-radius: 10px;
}
button.config-help:hover,
button.config-help:focus-visible {
  background: var(--tint);
}
.config-guide.admin-dialog {
  text-align: left;
  font-weight: 400;
  font-size: 14px;
  line-height: 1.65;
}
figure {
  margin: 16px 0;
  padding: 16px;
  background: var(--weak);
  border-radius: 14px;
}
.diagram {
  display: grid;
  grid-template-columns: 1fr auto 1fr auto 1fr;
  align-items: start;
  color: var(--accent);
  text-align: center;
  font-size: 13px;
  font-weight: 600;
}
.diagram > svg {
  margin-top: 12px;
  color: var(--muted);
}
.diagram i {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  margin: 0 auto 5px;
  border-radius: 13px;
  background: var(--surface);
}
figcaption {
  margin-top: 12px;
  color: var(--secondary);
  font-size: 13px;
}
.guide-terms {
  margin: 4px 0 0;
}
details + details {
  border-top: var(--edge);
}
details summary {
  display: flex;
  list-style: none;
  justify-content: space-between;
  align-items: center;
  min-height: 46px;
  padding: 6px 0;
  cursor: pointer;
  gap: 8px;
  font-weight: 650;
  color: var(--ink);
}
summary::-webkit-details-marker {
  display: none;
}
details[open] summary,
summary:hover {
  color: var(--accent);
}
details[open] summary svg {
  transform: rotate(180deg);
}
details p {
  margin: 0;
  padding: 0 0 14px;
  color: var(--secondary);
}
@media (max-width: 420px) {
  figure {
    padding: 12px 6px;
  }
  .diagram {
    font-size: 12px;
  }
  figcaption {
    padding: 0 6px;
  }
}
</style>
