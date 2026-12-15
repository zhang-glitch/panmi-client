<script setup lang="ts">
import { onMounted, ref, computed, useTemplateRef } from 'vue'
import type { Submission } from '@/api/tools'
import { useSiteStore } from '@/stores/site'
import { useSubmission } from './useSubmission'
const props = defineProps<{ entry?: Submission }>()
const emit = defineEmits<{ close: []; saved: [] }>()
const site = useSiteStore()
const modal = ref<HTMLDialogElement>()
const urlInput = useTemplateRef<HTMLInputElement>('urlInput')
const { draft, busy, error, urlError, tags, toggle, leave, submit, latest, acceptVersion } =
  useSubmission(
    props.entry,
    () => emit('saved'),
    () => urlInput.value?.focus(),
  )
const comparison = computed(() => latest.value?.candidate ?? latest.value?.approved)
// 输入法回车用于选词，只有普通回车结束当前标签。
function finishTag(e: KeyboardEvent) {
  if (e.isComposing) return
  e.preventDefault()
  draft.tags = tags.value.length ? tags.value.join('，') + '，' : ''
}
onMounted(() => modal.value?.showModal())
</script>
<template>
  <dialog
    ref="modal"
    aria-labelledby="submission-title"
    @cancel="!leave() && $event.preventDefault()"
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <h2 id="submission-title">{{ entry ? '编辑投稿' : '提交工具' }}</h2>
      <fieldset :disabled="busy">
        <label>
          工具名称
          <input required maxlength="48" v-model.trim="draft.name" />
        </label>
        <label>
          工具网址
          <input
            type="url"
            ref="urlInput"
            required
            maxlength="2048"
            placeholder="https://"
            v-model.trim="draft.url"
          />
        </label>
        <p role="alert" v-if="urlError">{{ urlError }}</p>
        <label>
          分类
          <select required v-model="draft.category">
            <option value="" disabled>选择分类</option>
            <option v-for="item in site.config?.tools.categories" :key="item.code" :value="item.code">
              {{ item.label }}
            </option>
          </select>
        </label>
        <label>
          简介
          <textarea
            required
            maxlength="160"
            aria-describedby="description-count"
            :placeholder="
              draft.category === 'other'
                ? '请说明工具用途，方便审核时归类'
                : '这个工具可以帮用户做什么？'
            "
            v-model.trim="draft.description"
          />
          <small id="description-count">{{ draft.description.length }} / 160</small>
        </label>
        <label>
          标签
          <input
            placeholder="多个标签用逗号分隔"
            v-model="draft.tags"
            @blur="draft.tags = tags.join('，')"
            @keydown.enter="finishTag"
          />
        </label>
        <div class="suggestions">
          <button
            type="button"
            class="chip"
            v-for="t in site.config?.tools.suggestedTags"
            :key="t"
            :aria-pressed="tags.includes(t)"
            @click="toggle(t)"
          >
            # {{ t }}
          </button>
        </div>
        <small v-if="!entry && site.config?.points">
          首次采纳 +{{ site.config.points.toolApproved }} 积分
        </small>
        <p v-if="error" role="alert">{{ error }}</p>
        <section v-if="comparison">
          <p>
            最新版本 · {{ comparison.name }} · {{ comparison.category }} ·
            {{ comparison.tags.join('，') }}
          </p>
          <p>{{ comparison.url }}</p>
          <p>{{ comparison.description }}</p>
          <button type="button" class="quiet" @click="acceptVersion">
            保留我的修改，按最新版本重审
          </button>
        </section>
        <div class="buttonrow">
          <button type="button" @click="leave() && emit('close')">取消</button>
          <button class="primary" :disabled="!!latest">{{ entry ? '提交重审' : '提交审核' }}</button>
        </div>
      </fieldset>
    </form>
  </dialog>
</template>
<style scoped>
#description-count {
  display: block;
  text-align: right;
}
section {
  overflow-wrap: anywhere;
}
.suggestions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.suggestions button {
  white-space: normal;
  overflow-wrap: anywhere;
}
[role='alert'] {
  color: var(--error);
}
fieldset {
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}
</style>
