<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'
const track = useId()
const flying = ref(false)
function launch(event?: PointerEvent) {
  if (
    event?.pointerType !== 'touch' &&
    window.matchMedia('(prefers-reduced-motion: no-preference)').matches
  ) {
    flying.value = true
  }
}
// 触屏没有悬停，进入时播放一次。鼠标快速划过也让整圈自然收尾。
onMounted(() => {
  if (window.matchMedia?.('(hover: none)').matches) launch()
})
</script>

<template>
  <h1 aria-label="PanMi" :class="{ flying }" @pointerenter="launch">
    <svg
      class="flight"
      @animationend.self="flying = false"
      @animationcancel.self="flying = false"
      viewBox="0 0 500 180"
      aria-hidden="true"
      fill="none"
      stroke-linecap="round"
    >
      <defs>
        <path
          :id="track"
          pathLength="100"
          d="M448 49 C518 74 378 129 230 151 C65 180 -6 149 38 105 C94 50 342 11 448 49Z"
        />
      </defs>
      <use :href="'#' + track" stroke="currentColor" opacity=".42" />
      <g class="comet">
        <use
          :href="'#' + track"
          stroke="currentColor"
          stroke-width="3"
          stroke-dasharray="16 84"
          opacity=".35"
        />
        <use
          :href="'#' + track"
          stroke="currentColor"
          stroke-width="4"
          stroke-dasharray="7 93"
          style="--lead: 9px"
        />
        <use
          :href="'#' + track"
          stroke="#fff"
          stroke-width="8"
          stroke-dasharray=".1 99.9"
          style="--lead: 16px"
        />
      </g>
    </svg>
    <span class="pan">Pan</span>
    <span class="mi">Mi</span>
    <i aria-hidden="true">✦</i>
  </h1>
</template>

<style scoped>
h1 {
  position: relative;
  display: inline-block;
  font:
    800 clamp(80px, 8vw, 126px)/1.1 'Segoe UI',
    sans-serif;
  letter-spacing: -0.045em;
  --sea: light-dark(#168fad, #54e7e2);
  --shine: light-dark(#77f5e4, #fff);
}
@media (max-width: 720px) {
  h1 {
    font-size: clamp(60px, 20vw, 76px);
  }
}
span {
  position: relative;
  color: transparent;
  background-image:
    linear-gradient(110deg, transparent 40%, var(--shine) 50%, transparent 60%), var(--ink-fill);
  background-size:
    300% 100%,
    100% 100%;
  background-position:
    100% 0,
    0 0;
  background-clip: text;
}
.pan {
  --ink-fill: linear-gradient(120deg, #1f5296 5%, #2686b4 54%, #24afa8);
}
.mi {
  --ink-fill: linear-gradient(#204477, #204477);
}
:global([data-theme='dark'] .orbit-title .pan) {
  --ink-fill: linear-gradient(112deg, #93bbff, #baf8ff 62%, #63e5de);
}
:global([data-theme='dark'] .orbit-title .mi) {
  --ink-fill: linear-gradient(#edfaff, #edfaff);
}
i {
  position: absolute;
  font-size: 0.41em;
  right: -0.91em;
  top: -0.02em;
  font-weight: 400;
  font-style: normal;
  letter-spacing: 0;
  color: light-dark(#1cb6ae, #57e6d9);
}
i::before,
i::after {
  content: '✦';
  position: absolute;
  font-size: 0.44em;
  opacity: 0;
}
i::before {
  top: -0.24em;
  right: -0.52em;
}
i::after {
  font-size: 0.28em;
  bottom: -0.48em;
  left: 0;
}
.flight {
  pointer-events: none;
  position: absolute;
  width: 142%;
  height: auto;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  opacity: 0;
  color: var(--sea);
}
.comet {
  filter: drop-shadow(0 0 4px var(--sea));
}
@keyframes orbit-pass {
  from {
    stroke-dashoffset: calc(16px - var(--lead, 0px));
  }
  to {
    stroke-dashoffset: calc(-84px - var(--lead, 0px));
  }
}
@keyframes orbit-light {
  0%,
  100% {
    opacity: 0;
  }
  12%,
  83% {
    opacity: 1;
  }
}
@keyframes shimmer {
  to {
    background-position:
      0 0,
      0 0;
  }
}
@keyframes twinkle {
  0% {
    opacity: 0;
    transform: scale(0.4) rotate(-40deg);
  }
  55% {
    opacity: 1;
    transform: scale(1.1) rotate(0);
  }
  100% {
    opacity: 0;
    transform: scale(0.7) rotate(35deg);
  }
}
@keyframes spark {
  0% {
    transform: scale(1) rotate(0);
  }
  22% {
    transform: scale(0.72) rotate(30deg);
  }
  81% {
    transform: scale(1.28) rotate(171deg);
  }
  100% {
    transform: scale(1) rotate(180deg);
  }
}
@media (prefers-reduced-motion: no-preference) {
  .flying .flight {
    animation: orbit-light 1050ms ease-out;
  }
  .flying .comet use {
    animation: orbit-pass 1050ms cubic-bezier(0.28, 0.12, 0.42, 0.96);
  }
  .flying .pan {
    animation: shimmer 540ms 90ms linear;
  }
  .flying .mi {
    animation: shimmer 420ms 330ms linear;
  }
  .flying i {
    animation: spark 1050ms ease-in-out;
  }
  .flying i::before {
    animation: twinkle 440ms 580ms ease-out;
  }
  .flying i::after {
    animation: twinkle 360ms 680ms ease-out;
  }
}
@media (forced-colors: active) {
  span {
    color: CanvasText;
    background: none;
  }
}
</style>
