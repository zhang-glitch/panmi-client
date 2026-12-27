<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import AppInput from '@/components/AppInput.vue'
import QuestionsList from '@/modules/site/QuestionsList.vue'
import { useQuestions } from './useQuestions'
import FaqArt from './FaqArt.vue'
import { titlePattern } from '../search/query'

const groups = useQuestions()
const active = ref('')
const input = useTemplateRef<InstanceType<typeof AppInput>>('input')
const keyword = ref('')
const pattern = computed(() => titlePattern(keyword.value.trim()))

// 搜索覆盖全部分类，输入后再按分类缩小范围。问答内容只在本地筛选。
function search(value: string) {
  keyword.value = value
  active.value = ''
}
function clear() {
  search('')
  input.value!.focus()
}
function selectCategory(key: string) {
  active.value = key
  // 分类栏吸顶后仍能切换。切换时回到问题开头，避免落在新列表的中段或页脚。
  window.scrollTo({ top: 0 })
}
const matches = computed(() =>
  groups.value.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => !pattern.value || pattern.value.test(item.title) || pattern.value.test(item.answer),
    ),
  })),
)
const total = computed(() => matches.value.reduce((count, group) => count + group.items.length, 0))
const categories = computed(() => [
  { name: '全部问题', icon: 'layers', key: '', count: total.value },
  ...matches.value.map((group) => ({
    name: group.name,
    icon: group.icon,
    key: group.name,
    count: group.items.length,
  })),
])
const visible = computed(() =>
  matches.value.filter((group) => group.items.length && (!active.value || active.value === group.name)),
)
</script>

<template>
  <div class="wrap faq-page">
    <header class="faq-hero">
      <FaqArt />
      <RouterLink to="/" class="home-link">
        <AppIcon name="back" :size="17" />
        返回首页
      </RouterLink>
      <h1>全部问答</h1>
      <div class="lookup" role="search" aria-label="站内问答">
        <AppIcon name="search" :size="21" />
        <AppInput
          embedded
          dismiss-on-enter
          ref="input"
          enterkeyhint="search"
          aria-label="搜索问答"
          placeholder="搜索问题或答案，如「积分」"
          maxlength="80"
          :model-value="keyword"
          @update:model-value="search"
          @keydown.esc="clear"
        />
        <button v-if="keyword" class="plain" aria-label="清空搜索" @click="clear">
          <AppIcon name="close" :size="18" />
        </button>
      </div>
    </header>
    <div class="faq-layout">
      <nav class="categories" aria-label="问答分类">
        <button
          v-for="category in categories"
          :key="category.key"
          :aria-pressed="active === category.key"
          :disabled="!category.count && !!category.key"
          @click="selectCategory(category.key)"
        >
          <AppIcon :name="category.icon" :size="18" />
          {{ category.name }}
          <span>{{ category.count }}</span>
        </button>
      </nav>
      <div class="answers">
        <p v-if="pattern && visible.length" class="result-count" role="status">
          找到 {{ active ? visible[0].items.length : total }} 个相关问题
        </p>
        <section v-for="group in visible" :key="group.name" class="topic">
          <h2>
            <AppIcon :name="group.icon" :size="20" />
            {{ group.name }}
          </h2>
          <QuestionsList :items="group.items" :highlight="pattern" />
        </section>
        <section v-if="!visible.length" class="no-match" role="status">
          <AppIcon name="search" :size="30" />
          <h2>没有匹配的问答</h2>
          <p>试试更短的关键词，比如「解锁」或「投稿」。</p>
          <button class="quiet" @click="clear">查看全部问题</button>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped src="./faq.css"></style>
