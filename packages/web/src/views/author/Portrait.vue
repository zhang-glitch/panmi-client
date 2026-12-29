<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import expressions from './art/expressions.webp'
import type { HeadSurface } from './headSurface'

import { laughing, poses, useJourney, type Chapter } from './choreography'

const props = defineProps<{
  surface?: HeadSurface
  chapter: Chapter
  chapters: readonly { key: Chapter; image: string }[]
  active: boolean
  paused: boolean
}>()
const stage = useTemplateRef<HTMLElement>('stage')
const { shot, position, phase, images } = useJourney(stage, props)
const key = computed(() => shot.value?.key ?? props.chapter)
const fallback = computed(() => images.value[key.value] === 'failed')
const open = computed(() => laughing(key.value))
const id = useId()
const head = useTemplateRef<SVGSVGElement>('head')
const ready = ref(false)
const failed = ref(false)
const renderable = computed(() => ready.value && images.value[key.value] === 'ready')
const emit = defineEmits<{ renderable: [value: boolean]; parallax: [dx: number, dy: number] }>()
const offset = ref('')
watch(renderable, (value) => emit('renderable', value))

// 两片眼睑沿同一条弧线闭合。虹膜始终在眼眶内，镜框不参与眨眼。
const closed = ref(0)
const upper = computed(() => {
  const t = closed.value
  return `M-67 0 C-46 ${-45 + 64 * t} 52 ${-46 + 66 * t} 63 ${10 - 9 * t}`
})
const lash = computed(
  () => upper.value + ` C51 ${-60 + 69 * closed.value} -44 ${-62 + 72 * closed.value} -78 -3 Z`,
)
const aperture = computed(() => {
  const t = closed.value
  return upper.value + ` C58 ${42 - 22 * t} -56 ${41 - 22 * t} -67 0 Z`
})
const iris = ref('')
const projected = ref<string[]>([])
watch(
  [() => props.active && !props.paused && renderable.value, () => props.surface],
  ([running, surface], _, cleanup) => {
    projected.value = []
    closed.value = 0
    iris.value = ''
    if (!head.value) return
    const face = head.value
    face.style.transform = ''
    if (!running) return
    if (surface) face.before(surface.canvas)
    let raf = 0,
      last = 0,
      timer = 0
    const restingY = () => (props.chapter === 'notes' ? 0.95 : props.chapter === 'work' ? 0.55 : 0)
    let x = 0,
      y = restingY(),
      eyeX = 0,
      eyeY = restingY(),
      yaw = 0,
      pitch = 0
    let leadX = 0,
      leadY = 0
    let nextBlink = performance.now() + 2300 + Math.random() * 2500
    let relax = 0
    let pointer: PointerEvent | undefined
    const wake = () => {
      clearTimeout(timer)
      if (!raf && !document.hidden) raf = requestAnimationFrame(step)
    }
    function step(now: number) {
      raf = 0
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000))
      last = now
      const pose = shot.value
      const movingScene = phase.value < 1 && pose
      // 每帧只处理最后一个指针位置。先读面部坐标，再单独移动人物和背景字。
      if (pointer) {
        const { clientX, clientY, pointerType } = pointer
        pointer = undefined
        if (!movingScene) {
          const r = face.getBoundingClientRect()
          x = Math.tanh((clientX - r.left - r.width * 0.56) / Math.max(180, innerWidth * 0.27))
          const targetY = (clientY - r.top - r.height * 0.64) / Math.max(210, innerHeight * 0.45)
          y = Math.max(-1, Math.min(1, targetY))
          relax = now + 2400
        }
        if (pointerType === 'mouse' && props.chapter === 'hello') {
          const dx = (clientX / innerWidth - 0.5) * 16
          const dy = (clientY / innerHeight - 0.5) * 12
          offset.value = `translate(${dx}px, ${dy}px)`
          emit('parallax', dx, dy)
        }
      }
      if (movingScene) {
        relax = 0
        x = pose.direction * (0.74 * pose.travel)
        y = 0.35 * Math.sin(phase.value * 2 * Math.PI) + restingY() * phase.value
      } else if (now > relax) {
        x = 0
        y = restingY()
      }
      const follow = (n: number, to: number, speed: number) => to + (n - to) * Math.exp(-dt * speed)
      eyeX = follow(eyeX, x, 17)
      eyeY = follow(eyeY, y, 17)
      // Two short, successive responses accelerate out of rest without a hard snap.
      leadX = follow(leadX, x, 10)
      leadY = follow(leadY, y, 10)
      yaw = follow(yaw, leadX, 7.8)
      pitch = follow(pitch, leadY, 7.8)
      iris.value = `translate(${eyeX * 13 - yaw * 4} ${eyeY * 9 - pitch * 2})`
      // A short blink masks the change from a smile to a concentrating expression.
      const age = movingScene ? (phase.value - 0.48) * 940 + 94 : now - nextBlink
      const t = Math.max(0, Math.min(1, age < 88 ? age / 88 : 1 - (age - 109) / 143))
      closed.value = t * t * (3 - 2 * t)
      if (age >= 252) nextBlink = now + 2900 + Math.random() * 3700
      const nod = pitch * 0.092 + closed.value * 0.012
      if (surface) projected.value = surface.turn(yaw * 0.164, nod, open.value, pose?.closeSmile)
      else
        face.style.transform = `perspective(780px) translate3d(${yaw * 1.25}%,${nod * 8}%,0) rotateY(${yaw * 8}deg) rotateX(${-nod * 50}deg)`
      const moving =
        Math.abs(yaw - x) + Math.abs(pitch - y) + Math.abs(leadX - x) + Math.abs(leadY - y) > 0.001
      if (moving || movingScene || now >= nextBlink) wake()
      else
        timer = window.setTimeout(
          wake,
          Math.max(1, Math.min(nextBlink, relax > now ? relax : Infinity) - now),
        )
    }
    function point(e: PointerEvent) {
      if (e.pointerType === 'touch') return
      pointer = e
      wake()
    }
    function reset() {
      pointer = undefined
      relax = 0
      if (document.hidden) {
        cancelAnimationFrame(raf)
        raf = 0
        clearTimeout(timer)
      } else wake()
    }
    const stop = watch(phase, wake)
    window.addEventListener('pointermove', point)
    document.addEventListener('pointerleave', reset)
    document.addEventListener('visibilitychange', reset)
    if (surface) projected.value = surface.turn(0, 0, open.value)
    wake()
    cleanup(() => {
      stop()
      if (surface && surface.canvas.nextSibling === face) surface.canvas.remove()
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      window.removeEventListener('pointermove', point)
      document.removeEventListener('pointerleave', reset)
      document.removeEventListener('visibilitychange', reset)
    })
  },
  { flush: 'post' },
)
</script>
<template>
  <span
    ref="stage"
    class="portrait"
    :class="{ fallback: active && fallback }"
    aria-hidden="true"
    v-show="active"
  >
    <span
      class="rig"
      :style="position"
      :class="{ loaded: fallback || (images[key] === 'ready' && (ready || failed)) }"
    >
      <span v-if="fallback" class="static-portrait" />
      <span
        v-show="!fallback"
        class="drift"
        :class="{ home: key === 'hello', still: paused, floating: phase < 1 || laughing(key) }"
        :style="{ transform: key === 'hello' && !paused ? offset : undefined }"
      >
        <span v-if="shot && shot.radius < 358" class="medallion" />
        <span
          class="crop"
          :style="
            shot && phase > 0 && phase < 1
              ? { clipPath: 'circle(var(--radius) at 0px -170px)' }
              : undefined
          "
        >
          <span v-if="ready" class="neck" :style="poses[key].neck" />
          <img
            v-for="chapter in chapters"
            :key="chapter.key"
            class="body"
            v-show="key === chapter.key"
            :src="chapter.image"
            @load="images[chapter.key] = 'ready'"
            @error="images[chapter.key] = 'failed'"
            :fetchpriority="chapter.key === props.chapter ? 'high' : 'low'"
            :style="ready ? poses[chapter.key].body : { ...poses[chapter.key].body, clipPath: 'none' }"
            alt=""
            draggable="false"
          />
          <span class="head">
            <svg ref="head" viewBox="0 0 887 887">
              <defs>
                <radialGradient :id="id + '-skin'">
                  <stop stop-color="#ffd2b5" />
                  <stop offset=".78" stop-color="#fac6a7" />
                  <stop offset="1" stop-color="#f6b390" stop-opacity="0" />
                </radialGradient>
                <radialGradient :id="id + '-white'" cy=".7">
                  <stop stop-color="#fff8f3" />
                  <stop offset=".7" stop-color="#f9e8df" />
                  <stop offset="1" stop-color="#d3b3a2" />
                </radialGradient>
                <linearGradient :id="id + '-iris'" x2="0" y2="1">
                  <stop stop-color="#190e0e" />
                  <stop offset=".5" stop-color="#442316" />
                  <stop offset="1" stop-color="#b86a36" />
                </linearGradient>
                <clipPath :id="id + '-eye'"><path :d="aperture" /></clipPath>
              </defs>
              <image
                :opacity="projected.length ? 0 : 1"
                :href="expressions"
                :x="open ? 0 : -887"
                width="1774"
                height="887"
                @load="ready = true"
                @error="failed = true"
              />
              <g v-if="ready">
                <g
                  v-for="(side, i) in [-1, 1]"
                  :key="side"
                  :transform="
                    projected[i] || 'translate(' + (500 + side * 120) + ' 571) scale(' + -side + ' 1)'
                  "
                >
                  <ellipse cy="-1" rx="88" ry="48" :fill="'url(#' + id + '-skin)'" />
                  <g v-if="closed < 0.96" :clip-path="'url(#' + id + '-eye)'">
                    <rect x="-72" y="-42" width="144" height="79" :fill="'url(#' + id + '-white)'" />
                    <g :transform="'scale(' + -side + ' 1)'">
                      <g class="iris" :transform="iris">
                        <ellipse
                          :cx="-side * 4"
                          cy="1"
                          rx="38"
                          ry="40"
                          :fill="'url(#' + id + '-iris)'"
                          stroke="#2d150f"
                          stroke-width="3"
                        />
                        <circle :cx="-side * 4" r="18" fill="#211311" />
                        <circle :cx="10 - side * 4" cy="-13" r="7" fill="#fffaf6" />
                        <circle :cx="-17 - side * 4" cy="14" r="3" fill="#ffdcaa" />
                      </g>
                    </g>
                  </g>
                  <path :d="lash" fill="#2b130f" />
                </g>
              </g>
            </svg>
          </span>
          <img
            v-if="renderable && poses[key].front"
            class="front"
            :src="chapters.find((c) => c.key === key)?.image"
            :style="poses[key].front"
            alt=""
            draggable="false"
          />
        </span>
      </span>
    </span>
  </span>
</template>
<style scoped>
.portrait {
  position: absolute;
  inset: 0;
  pointer-events: none;
  user-select: none;
  overflow: clip;
  overflow-clip-margin: 55px;
  z-index: 2;
}
.rig:not(.loaded) {
  visibility: hidden;
}
.static-portrait {
  position: absolute;
  width: 360px;
  aspect-ratio: 1;
  translate: -50% -50%;
  border-radius: 50%;
  background: #ffebd2 url('./art/portrait.webp') center / 90% auto no-repeat;
}
.rig,
.drift,
.head,
.crop,
.body,
.front {
  position: absolute;
  display: block;
  transform-origin: 0 0;
  max-width: none;
}
.rig,
.drift {
  left: 0;
  top: 0;
}
.drift {
  transition: transform 0.5s var(--ease);
}
.drift.floating:not(.still) {
  animation: drift 5.6s ease-in-out infinite;
}
.drift.still.home {
  transform: none;
  transition: none;
}
.front {
  opacity: var(--foreground, 1);
}
@keyframes drift {
  50% {
    translate: 0 calc(-11px * var(--hover, 0));
  }
}
.crop {
  left: 0;
  top: 0;
}
.medallion {
  position: absolute;
  left: 0;
  top: -170px;
  translate: -50% -50%;
  width: calc(var(--radius) * 2);
  aspect-ratio: 1;
  border-radius: 50%;
  opacity: var(--glow);
  background: linear-gradient(145deg, #ffdb8d, #ff911a);
  box-shadow:
    0 0 0 7px #fff,
    0 0 0 10px #ffa23a,
    0 16px 32px #b4551424;
}
.head {
  width: 360px;
  height: 360px;
  left: -198px;
  top: -344px;
}
.neck {
  position: absolute;
  top: 0;
  height: 72px;
}
/* The band sits behind the neck and both earpieces occlude it. */
.neck::before,
.neck::after {
  content: '';
  position: absolute;
}
.neck::before {
  inset: -16px -40% 5px;
  border-radius: 52% 52% 22% 22% / 41% 41% 36% 36%;
  transform: rotate(-5deg);
  background: linear-gradient(90deg, #2c2424, #110f12 22%, #342728 75%, #110f13);
  box-shadow:
    inset 0 2px 2px #986f5e,
    inset 0 4px 1px #493737;
}
.home .neck::before {
  top: -21px;
}
.neck::after {
  inset: -38px -13% 0;
  clip-path: polygon(
    7% 0,
    93% 0,
    88% 32%,
    88% 46%,
    91% 55%,
    100% 68%,
    100% 100%,
    0 100%,
    0 68%,
    9% 55%,
    12% 46%,
    12% 32%
  );
  background:
    radial-gradient(ellipse 74% 52% at 47% 19%, #58210ed9 18%, #843e2394 50%, transparent 88%),
    linear-gradient(0deg, #71341b99 0%, transparent 53%),
    linear-gradient(90deg, #6e3826, #c57d58 24%, #eba47e 51%, #fac095 77%, #ffd8b3 89%, #b56d50);
}
.head svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  transform-origin: 55% 89%;
}
</style>
