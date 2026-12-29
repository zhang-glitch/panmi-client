<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
</script>

<template>
  <RouterLink class="meet-author" to="/about" aria-label="认识盘觅作者">
    <span aria-hidden="true"></span>
    <strong>认识作者</strong>
    <AppIcon name="arrow" class="entry-arrow" />
  </RouterLink>
</template>

<style scoped>
.meet-author span {
  display: block;
  width: 42px;
  flex: none;
  aspect-ratio: 1;
  border-radius: 50%;
  background: #ffebd2 url('../../author/art/wave.webp') 0 0 / 200% 200%;
  box-shadow: 0 3px 9px #7346181a;
}
.meet-author strong {
  flex: 1;
  font-size: 16px;
}
/* 侧边留白足够才悬浮，二维码与回顶按钮之间留出间距。 */
@media (min-width: 1250px) and (min-height: 720px) {
  .shortcuts .meet-author {
    position: fixed;
    z-index: 6;
    right: clamp(20px, 4vw - 28px, 52px);
    bottom: 85px;
    width: 68px;
    padding: 0;
    background: transparent;
    border-radius: 50%;
    box-shadow: none;
  }
  .meet-author span {
    width: 100%;
    outline: 2px solid #fffe;
    box-shadow: 0 6px 18px #23457524;
  }
  .meet-author strong {
    position: absolute;
    right: calc(100% + 10px);
    white-space: nowrap;
    padding: 7px 12px;
    border-radius: 18px 18px 3px 18px;
    font-size: 13px;
    background: var(--surface);
    box-shadow: 0 4px 12px #31568b16;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.18s;
  }
  .meet-author:is(:hover, :focus-visible) strong {
    opacity: 1;
  }
}
@media (max-width: 1100px), (min-width: 1250px) and (min-height: 720px) {
  .meet-author .entry-arrow {
    display: none;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .meet-author span {
    animation:
      wave-hello 4.6s steps(1) infinite,
      bob 4s ease-in-out infinite;
    transition: scale 0.25s;
  }
  .meet-author:hover span {
    animation-duration: 1.65s, 4s;
    scale: 1.09;
  }
  @keyframes bob {
    50% {
      translate: 0 -3px;
    }
  }
  @keyframes wave-hello {
    0%,
    20%,
    50%,
    100% {
      background-position: 0 0;
    }
    8%,
    32% {
      background-position: 100% 0;
    }
    40% {
      background-position: 0 100%;
    }
    78% {
      background-position: 100% 100%;
    }
    85% {
      background-position: 0 0;
    }
  }
}
</style>
