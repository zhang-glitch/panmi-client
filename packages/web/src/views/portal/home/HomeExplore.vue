<script setup lang="ts">
import { ref, onDeactivated } from 'vue'
import { useSiteStore } from '@/stores/site'
import AppIcon from '@/components/AppIcon.vue'
import SiteDialog from '@/modules/site/SiteDialog.vue'
import QuestionsList from '@/modules/site/QuestionsList.vue'
import { useFeaturedQuestions } from '@/modules/site/useFeaturedQuestions'
const featured = useFeaturedQuestions()
const site = useSiteStore()
const showTips = ref(false)
const emit = defineEmits<{ search: [keyword: string] }>()
const guides = [
  {
    title: '学习教程',
    examples: [
      ['先搜主题，少加限定词', '摄影入门'],
      ['结果太多，加上具体方向', '摄影 构图'],
      ['查软件教程，试试英文名称', 'Blender 教程'],
    ],
  },
  {
    title: '办公模板',
    examples: [
      ['先说明使用场景', '项目周报'],
      ['加上需要的文件格式', '项目周报 PPT'],
      ['换个常用说法', '工作汇报 PPT'],
    ],
  },
  {
    title: '设计素材',
    examples: [
      ['先定素材类型', '图标素材'],
      ['加上风格，缩小范围', '线性图标'],
      ['需要矢量图时，加上格式', '线性图标 SVG'],
    ],
  },
]
const guide = ref(guides[0])
onDeactivated(() => {
  showTips.value = false
})
</script>
<template>
  <div class="explore">
    <section class="shortcuts" aria-label="探索盘觅">
      <button class="start" aria-haspopup="dialog" @click="showTips = true">
        <i><AppIcon name="search" :size="26" /></i>
        <span>
          <strong>搜索技巧</strong>
          <small>试搜教程、模板和设计素材</small>
        </span>
        <AppIcon name="arrow" :size="18" />
      </button>
      <RouterLink to="/tools" class="kit">
        <i><AppIcon name="tools" :size="25" /></i>
        <span>
          <strong>实用工具库</strong>
          <small>按用途查找、收藏和推荐工具</small>
        </span>
        <AppIcon name="arrow" :size="18" />
      </RouterLink>
      <RouterLink v-if="site.hasBoards" to="/github" class="projects">
        <i><AppIcon name="code" :size="27" /></i>
        <span>
          <strong>GitHub 榜单</strong>
          <small>发现近期热门的开源项目</small>
        </span>
        <AppIcon name="arrow" :size="18" />
      </RouterLink>
    </section>
    <section class="faq" aria-labelledby="faq-title">
      <div class="intro">
        <h2 id="faq-title">精选问答</h2>
        <p>从第一次搜索到解锁分享，了解盘觅怎么用。</p>
        <RouterLink class="all-questions" to="/faq">
          全部问答
          <AppIcon name="arrow" :size="17" />
        </RouterLink>
        <div class="planet" aria-hidden="true">
          <i />
          <AppIcon name="spark" :size="22" />
        </div>
      </div>
      <QuestionsList :items="Object.values(featured)" />
    </section>
  </div>
  <SiteDialog v-if="showTips" title="搜索技巧" @close="showTips = false">
    <p class="tips-intro">选个场景，点击示例直接搜索。</p>
    <div class="topics" role="group" aria-label="搜索场景">
      <button
        v-for="item in guides"
        :key="item.title"
        :aria-pressed="guide.title === item.title"
        @click="guide = item"
      >
        {{ item.title }}
      </button>
    </div>
    <button
      class="example"
      v-for="[title, word] in guide.examples"
      :key="word"
      @click="emit('search', word)"
    >
      <span>
        {{ title }}
        <strong>{{ word }}</strong>
      </span>
      <AppIcon name="search" :size="19" />
    </button>
    <p class="tips-end">想看最近分享的资料？在结果页按时间筛选，再选你常用的网盘。</p>
  </SiteDialog>
</template>
<style scoped>
.explore {
  width: min(1040px, 90%);
  margin: 0 auto clamp(32px, 4vw, 56px);
  --glass: color-mix(in srgb, var(--surface) 68%, transparent);
  --rim: color-mix(in srgb, var(--surface) 82%, transparent);
}
:global([data-theme='dark'] .explore) {
  --rim: #a3caff2b;
}
.shortcuts {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 16px;
}
.shortcuts > * {
  display: flex;
  min-width: 0;
  align-items: center;
  text-align: left;
  white-space: normal;
  gap: 14px;
  padding: 22px 20px;
  background: var(--glass);
  border-radius: 20px;
  color: var(--ink);
  transition:
    transform 0.2s,
    box-shadow 0.2s,
    background 0.2s;
}
.start {
  --from: #62b6fe;
  --to: #3565cc;
}
.kit {
  --from: #47d9c0;
  --to: #0d928e;
}
.projects {
  --from: #a69afe;
  --to: #635acd;
}
.shortcuts i {
  position: relative;
  flex: none;
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  background: linear-gradient(145deg, var(--from), var(--to));
  color: white;
  border-radius: 16px;
  box-shadow:
    inset 0 1px 2px #ffffff73,
    0 3px 9px color-mix(in srgb, var(--to) 13%, transparent);
}
.shortcuts span {
  flex: 1;
}
.shortcuts strong {
  font-size: 17px;
  line-height: 1.4;
}
.shortcuts small {
  display: block;
  margin-top: 4px;
  color: var(--secondary);
  text-wrap: pretty;
}
.shortcuts > * > svg {
  color: var(--muted);
  transition: transform 0.2s;
}
@media (hover: hover) {
  .shortcuts > *:hover {
    background: var(--surface);
    @media (prefers-reduced-motion: no-preference) {
      transform: translateY(-3px);
    }
    box-shadow: 0 14px 30px #14336a14;
  }
  .shortcuts > *:hover > svg {
    color: var(--accent);
    @media (prefers-reduced-motion: no-preference) {
      transform: translateX(3px);
    }
  }
}
.faq {
  display: grid;
  grid-template-columns: minmax(215px, 32%) minmax(0, 1fr);
  gap: 8%;
  margin-top: 22px;
  padding: 24px clamp(24px, 4vw, 56px);
  border-radius: 24px;
  background: var(--glass);
  border: 1px solid var(--rim);
}
.intro {
  padding: 17px 0 0;
}
.intro h2 {
  font-size: 25px;
  letter-spacing: 0.03em;
}
.intro p {
  font-size: 14px;
  line-height: 1.9;
  color: var(--secondary);
  margin-top: 14px;
  text-wrap: pretty;
}
.all-questions {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--accent);
  border-radius: 22px;
  background: var(--tint);
  font-size: 14px;
  font-weight: 600;
  padding: 0 16px;
  min-height: 42px;
  margin-top: 16px;
}
.all-questions:hover {
  color: white;
  background: var(--button);
}
.planet {
  position: relative;
  width: 148px;
  height: 100px;
  margin: 14px 0 0;
  color: var(--accent);
}
.planet i,
.planet::after,
.planet::before {
  content: '';
  position: absolute;
  border-radius: 50%;
}
.planet i {
  width: 70px;
  height: 70px;
  left: 34px;
  top: 17px;
  background: radial-gradient(circle at 32% 22%, #c6fcfa, #58cacd 39%, #4b91d1 70%, #30559b);
  box-shadow:
    inset -6px -6px 12px #2c4f9c4d,
    0 10px 28px #308cc22e;
}
.planet::after,
.planet::before {
  inset: 34px 12px 29px 2px;
  border: 3px solid #639fde;
  transform: rotate(-21deg);
}
.planet::after {
  clip-path: inset(50% 0 0);
  border-color: #91c6ff;
}
.planet svg {
  position: absolute;
  right: 0;
  top: 4px;
}
.tips-intro,
.tips-end {
  font-size: 14px;
  line-height: 1.75;
  margin: 0 0 14px;
}
.tips-end {
  margin: 14px 0 0;
}
.topics {
  display: flex;
  gap: 4px;
  margin-bottom: 14px;
  padding: 4px;
  background: var(--weak);
  border-radius: 14px;
}
.topics button {
  flex: 1;
  font-size: 14px;
  min-height: 40px;
  padding: 0;
  border-radius: 10px;
  color: var(--secondary);
}
.topics button:hover {
  color: var(--accent);
}
.topics [aria-pressed='true'] {
  color: var(--accent);
  background: var(--surface);
  font-weight: 600;
  box-shadow: 0 2px 6px #0b284514;
}
.example {
  display: flex;
  align-items: center;
  width: 100%;
  justify-content: space-between;
  padding: 13px 15px;
  text-align: left;
  white-space: normal;
  background: var(--weak);
  color: var(--secondary);
  border-radius: 14px;
  font-size: 13px;
}
.example + .example {
  margin-top: 10px;
}
.example strong {
  display: block;
  color: var(--accent);
  font-size: 16px;
  margin-top: 3px;
}
.example:hover {
  background: var(--tint);
}
.shortcuts > *:active,
.example:active {
  @media (prefers-reduced-motion: no-preference) {
    transform: scale(0.985);
  }
  background: var(--tint);
}
@media (max-width: 1100px) {
  .shortcuts {
    gap: 12px;
  }
  .shortcuts > * {
    gap: 11px;
    padding: 18px 14px;
  }
  .shortcuts i {
    width: 42px;
    height: 42px;
    border-radius: 14px;
  }
  .shortcuts > * > svg {
    display: none;
  }
}
@media (min-width: 841px) and (max-width: 980px) {
  .shortcuts > * {
    flex-direction: column;
    text-align: center;
    justify-content: flex-start;
  }
}
@media (max-width: 840px) {
  .shortcuts {
    grid-auto-flow: row;
    gap: 10px;
  }
  .shortcuts > * {
    padding: 14px 17px;
    gap: 14px;
    border-radius: 17px;
  }
  .shortcuts > * > svg {
    display: block;
  }
  .shortcuts strong {
    font-size: 16px;
  }
  .shortcuts small {
    margin-top: 2px;
  }
  .faq {
    display: block;
    margin-top: 16px;
    padding: 20px 20px 6px;
    border-radius: 20px;
  }
  .intro {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 0 4px;
  }
  .intro p {
    display: none;
  }
  .all-questions {
    background: transparent;
    margin: 0;
    padding: 0 6px;
  }
  .intro h2 {
    font-size: 21px;
  }
  .planet {
    display: none;
  }
}
@media (max-width: 370px) {
  .shortcuts > * {
    padding: 13px;
    gap: 10px;
  }
  .shortcuts small {
    font-size: 12px;
  }
  .faq {
    padding-inline: 15px;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .shortcuts i,
  .example svg,
  .all-questions svg,
  .planet,
  .planet svg {
    transition: transform 0.38s var(--ease-out);
  }
  .all-questions {
    transition:
      color 0.18s,
      background-color 0.18s;
  }
  .example {
    animation: panmi-fade 180ms ease-out;
  }
  .topics button:active,
  .all-questions:active {
    scale: 0.97;
  }
  @media (hover: hover) and (pointer: fine) {
    .start:is(:hover, :focus-visible) i {
      transform: rotate(-9deg) scale(1.05);
    }
    .kit:is(:hover, :focus-visible) i {
      transform: rotate(7deg) scale(1.05);
    }
    .projects:is(:hover, :focus-visible) i {
      transform: translateY(-2px) scale(1.06);
    }
    .all-questions:hover svg,
    .example:hover svg {
      transform: translateX(3px);
    }
    .intro:hover .planet {
      transform: translateY(-5px) rotate(-6deg);
    }
    .intro:hover .planet svg {
      transform: rotate(72deg) scale(1.16);
    }
  }
}
</style>
