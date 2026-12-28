<script setup lang="ts">
import { ref } from 'vue'
import BrandMark from '@/components/BrandMark.vue'
import SupportDialog from '@/modules/site/support/SupportDialog.vue'
import AboutDialog from '@/modules/site/AboutDialog.vue'
import { useSiteStore } from '@/stores/site'
import AppIcon from '@/components/AppIcon.vue'

const site = useSiteStore()
const supportOpen = ref(false)
const year = new Date().getFullYear()
</script>
<template>
  <footer class="footer">
    <div class="footer-inner">
      <div class="foot-main">
        <div class="signature">
          <RouterLink to="/">
            <BrandMark />
            <strong>{{ site.config?.site.siteName || '盘觅' }}</strong>
            <span>PanMi</span>
          </RouterLink>
          <p>
            一次搜索，汇集多个来源的公开资料。
            <br />
            按网盘和时间筛选，按相关度排序。
          </p>
        </div>
        <div class="directory">
          <h3>探索</h3>
          <RouterLink to="/">资料搜索</RouterLink>
          <RouterLink to="/tools">工具库</RouterLink>
          <RouterLink v-if="site.hasBoards" to="/github">GitHub 榜单</RouterLink>
          <RouterLink to="/account">个人中心</RouterLink>
        </div>
        <div class="foot-links">
          <h3>帮助与联系</h3>
          <AboutDialog />
          <RouterLink to="/faq">全部问答</RouterLink>
          <a v-if="site.feedback" :href="site.feedback" target="_blank" rel="noopener noreferrer">
            意见反馈
            <AppIcon name="jump" :size="13" />
          </a>
        </div>
        <div class="support">
          <h3>支持盘觅</h3>
          <p>推荐工具、反馈问题，都是支持。也欢迎请开发者喝杯咖啡。</p>
          <button aria-haspopup="dialog" @click="supportOpen = true">
            <span class="support-heart" aria-hidden="true">
              <AppIcon name="heart" :size="18" />
              <AppIcon class="sparkle" name="spark" :size="10" />
              <AppIcon class="float-heart" name="heart" :size="11" />
              <AppIcon class="sparkle" name="spark" :size="8" />
            </span>
            自愿赞助
          </button>
        </div>
      </div>
      <slot />
      <div class="footnote">
        <span>© {{ year }} PanMi</span>
        <p>{{ site.config?.site.disclaimer || '信息来自公开渠道，本站不存储文件，不保证链接有效性' }}</p>
      </div>
    </div>
    <SupportDialog v-if="supportOpen" @close="supportOpen = false" />
  </footer>
</template>
<style scoped>
.footer {
  background: color-mix(in srgb, var(--surface) 74%, transparent);
  border-top: 1px solid color-mix(in srgb, var(--secondary) 12%, transparent);
  color: var(--secondary);
}
.footer-inner {
  width: min(1040px, 90%);
  margin: auto;
}
.foot-main {
  display: grid;
  grid-template-columns: 1.55fr 0.8fr 0.95fr 1.2fr;
  gap: 4%;
  padding: 38px 0 30px;
}
.signature a {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: var(--ink);
  font-size: 20px;
  max-width: 100%;
}
.signature strong {
  overflow-wrap: anywhere;
  line-height: 1.4;
}
.signature span {
  font-size: 16px;
  color: var(--accent);
  font-weight: 600;
}
.signature svg {
  width: 32px;
  height: 34px;
}
.signature p,
.support p {
  font-size: 14px;
  line-height: 1.8;
  margin-top: 10px;
  text-wrap: pretty;
}
.footer h3 {
  color: var(--ink);
  font-size: 15px;
  margin-bottom: 9px;
}
.directory,
.foot-links {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
.directory a,
.foot-links > :is(a, button),
.foot-links > :slotted(button) {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 32px;
  font-size: 14px;
}
.foot-links > button:hover,
.directory a:hover,
.foot-links > a:hover {
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 4px;
}
.support button {
  min-height: 40px;
  padding: 0 17px;
  border-radius: 24px;
  background: var(--tint);
  color: var(--accent);
  font-size: 14px;
  font-weight: 600;
  margin-top: 15px;
  position: relative;
  isolation: isolate;
  transition:
    color 0.18s,
    box-shadow 0.24s,
    translate 0.24s var(--ease-out),
    scale 0.16s;
}
.support button::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background: linear-gradient(112deg, #275ebe, #6551bf 64%, #974589);
  opacity: 0;
  transition: opacity 0.24s;
}
.support-heart {
  position: relative;
  display: grid;
  place-items: center;
  pointer-events: none;
}
.support-heart > svg:first-child {
  fill: transparent;
  transition: fill 0.22s;
}
.support-heart > svg:not(:first-child) {
  position: absolute;
  opacity: 0;
}
.sparkle {
  --x: -17px;
  --y: -21px;
  color: #ffe3a9;
}
.float-heart {
  --x: 4px;
  --y: -30px;
  fill: #ff799a;
  color: #ff799a;
}
.sparkle:last-child {
  --x: 17px;
  --y: -18px;
  color: white;
}
.support button:is(:hover, :focus-visible) {
  color: white;
  box-shadow: 0 6px 18px #493a9c30;
}
.support button:is(:hover, :focus-visible)::before {
  opacity: 1;
}
.support button:is(:hover, :focus-visible) .support-heart > svg:first-child {
  fill: #ffabc2;
}
@media (prefers-reduced-motion: no-preference) {
  .support button:is(:hover, :focus-visible) {
    translate: 0 -2px;
  }
  .support button:active {
    scale: 0.96;
    translate: 0;
  }
  .support button:is(:hover, :focus-visible) .support-heart > svg:first-child {
    animation: beat 0.62s ease-out;
  }
  .support button:is(:hover, :focus-visible) .support-heart > svg:not(:first-child) {
    animation: thanks 0.7s 0.08s ease-out;
  }
  .support button:is(:hover, :focus-visible) .support-heart > svg:last-child {
    animation-delay: 0.18s;
  }
}
@keyframes beat {
  20% {
    transform: scale(1.26) rotate(-9deg);
  }
  42% {
    transform: scale(0.97);
  }
  62% {
    transform: scale(1.13) rotate(4deg);
  }
}
@keyframes thanks {
  0% {
    opacity: 0;
    transform: translateY(-4px) scale(0.55);
  }
  35%,
  60% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(var(--x), var(--y)) scale(1.08) rotate(14deg);
  }
}
.footnote {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  border-top: 1px solid color-mix(in srgb, var(--secondary) 16%, transparent);
  padding: 19px 0 24px;
  /* 与两侧页边距一起为固定的回顶按钮留出空间。 */
  padding-inline-end: max(0px, 66px - 5vw);
  color: var(--muted);
  font-size: 13px;
}
.footnote span {
  flex: none;
}
.footnote p {
  overflow-wrap: anywhere;
}
@media (max-width: 980px) {
  .directory {
    display: none;
  }
  .foot-main {
    grid-template-columns: 1.4fr 1fr 1.2fr;
  }
}
@media (max-width: 840px) {
  .foot-main {
    grid-template-columns: 1fr;
    gap: 18px;
    padding: 26px 0;
  }
  .foot-links {
    flex-flow: row wrap;
    gap: 0 20px;
    align-items: center;
  }
  .foot-links h3 {
    width: 100%;
    margin-bottom: 0;
  }
  .signature p {
    margin-top: 3px;
  }
  .support {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    column-gap: 14px;
    border-top: var(--edge);
    padding-top: 21px;
  }
  .support h3 {
    margin: 0;
  }
  .support p {
    font-size: 13px;
    margin-top: 4px;
  }
  .support button {
    grid-column: 2;
    grid-row: 1/3;
    margin: 0;
    min-height: 44px;
    padding: 0 14px;
  }
  .foot-links > :is(a, button),
  .foot-links > :slotted(button) {
    min-height: 44px;
  }
  .footnote {
    flex-direction: column-reverse;
    gap: 6px;
    text-align: center;
    font-size: 12px;
    padding: 16px max(0px, 66px - 5vw) 19px;
    text-wrap: balance;
  }
}
</style>
