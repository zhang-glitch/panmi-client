<script setup lang="ts">
import { computed } from 'vue'
import AppInput from '@/components/AppInput.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import type { SiteFields } from '@/api/admin/site'
import { defaultAuthor } from '@/views/author/profile'
import { authorIssue } from '../validation'

const props = defineProps<{ data: SiteFields }>()
const author = computed(() => props.data.author ?? defaultAuthor)
const fields = [
  ['name', '昵称', 8],
  ['tagline', '一句话介绍', 30],
  ['wechat', '微信号', 50],
  ['resume', '简历链接', 500],
] as const
type Info = (typeof fields)[number][0] | 'bio'
type Platform = keyof typeof defaultAuthor.links
function update(key: Info | Platform, text: string) {
  const current = author.value
  props.data.author = Object.hasOwn(current.links, key)
    ? { ...current, links: { ...current.links, [key]: text.trim() } }
    : { ...current, [key]: key === 'wechat' || key === 'resume' ? text.trim() : text }
}
</script>
<template>
  <section class="author-settings">
    <div class="intro">
      <img src="@/views/author/art/about.webp" alt="" loading="lazy" />
      <div>
        <strong>嗨，我是{{ author.name }}。</strong>
        <p>{{ author.tagline }}</p>
      </div>
      <a href="/about" target="_blank" rel="noopener">查看当前主页 ↗</a>
    </div>
    <div class="entry-setting">
      <div>
        <strong>在首页显示「认识作者」</strong>
        <p>同时控制电脑和手机端。关闭后，访客仍可通过链接访问作者主页。</p>
      </div>
      <AppSwitch
        :model-value="data.authorEntryEnabled"
        aria-label="在首页显示「认识作者」"
        @update:model-value="data.authorEntryEnabled = $event"
      />
    </div>
    <p class="hint">保存后，以下资料将对所有访客公开。微信、简历和社交平台可留空，相应入口会隐藏。</p>
    <div class="inputs">
      <label v-for="[key, label, limit] in fields" :key="key">
        <span :class="{ 'required-label': key === 'name' || key === 'tagline' }">{{ label }}</span>
        <AppInput
          :model-value="author[key]"
          :aria-label="label"
          :maxlength="limit"
          :placeholder="key === 'resume' ? 'https://…' : undefined"
          :aria-invalid="authorIssue(key, author[key]) ? 'true' : undefined"
          @update:model-value="update(key, $event)"
        />
        <span class="input-problem" v-if="authorIssue(key, author[key])">
          {{ authorIssue(key, author[key]) }}
        </span>
      </label>
      <label class="bio">
        <span class="required-label">个人简介</span>
        <AppTextarea
          :model-value="author.bio"
          aria-label="个人简介"
          maxlength="100"
          :rows="2"
          :aria-invalid="authorIssue('bio', author.bio) ? 'true' : undefined"
          @update:model-value="update('bio', $event)"
        />
        <span class="input-problem" v-if="authorIssue('bio', author.bio)">
          {{ authorIssue('bio', author.bio) }}
        </span>
      </label>
      <label v-for="(url, key) in author.links" :key="key">
        {{ key }}链接
        <AppInput
          :model-value="url"
          :aria-label="key + '链接'"
          maxlength="500"
          placeholder="https://…"
          :aria-invalid="authorIssue(key, url) ? 'true' : undefined"
          @update:model-value="update(key, $event)"
        />
        <span class="input-problem" v-if="authorIssue(key, url)">{{ authorIssue(key, url) }}</span>
      </label>
    </div>
  </section>
</template>
<style scoped>
.intro {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 18px;
  border-radius: 14px;
  background: var(--tint);
  flex-wrap: wrap;
}
.intro img {
  height: 88px;
  width: 54px;
  object-fit: contain;
}
.intro div {
  flex: 1;
  min-width: 128px;
  overflow-wrap: anywhere;
}
.intro strong {
  font-size: 19px;
}
.intro p,
.entry-setting p,
.hint {
  color: var(--secondary);
  font-size: 14px;
  line-height: 1.65;
}
.entry-setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 0;
  border-bottom: var(--edge);
}
.entry-setting p {
  margin-top: 4px;
}
.intro a {
  color: var(--accent);
  font-size: 14px;
}
.hint {
  margin: 14px 0;
}
.inputs {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.inputs label {
  display: grid;
  gap: 7px;
  align-content: start;
}
.bio {
  grid-column: 1/-1;
}
@media (max-width: 760px) {
  .inputs {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 720px) {
  .entry-setting {
    padding-block: 10px;
  }
  .hint {
    margin-block: 8px;
  }
  .inputs {
    row-gap: 10px;
  }
}
</style>
