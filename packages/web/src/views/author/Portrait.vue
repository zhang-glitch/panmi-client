<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import expressions from './art/expressions.webp'
import type { HeadSurface } from './headSurface'

// 原画像素坐标。下巴对准颈部，铅笔、手指与袖口单独放到眼镜前景。
const frames = {
  hello: {
    chin: [582, 401],
    size: 467,
    cut: '0,434 453,434 490,402 534,374 637,345 671,379 745,395 752,0',
  },
  work: {
    chin: [690, 297],
    size: 333,
    cut: '0,304 596,304 626,282 656,264 730,242 768,263 800,254 811,0',
  },
  notes: {
    chin: [646, 411],
    size: 448,
    cut: '0,395 493,390 509,373 536,373 555,358 616,348 710,321 749,338 784,320 794,0',
    front: '563,464 613,380 621,379 627,383 626,391 577,471',
  },
  me: {
    chin: [611, 322],
    size: 354,
    cut: '0,298 443,298 483,313 501,323 533,335 565,324 600,283 663,292 675,312 707,314 751,311 752,0',
    front:
      '414,334 433,298 454,280 467,274 494,252 519,232 524,230 526,234 520,242 491,272 488,279 501,293 506,309 498,316 460,341 430,352',
  },
  contact: {
    chin: [685, 366],
    size: 386,
    cut: '0,385 579,385 614,349 658,330 744,295 798,321 812,0',
    front: '790,367 821,272 858,208 896,166 850,377 808,455',
  },
} as const
const props = defineProps<{
  surface?: HeadSurface
  chapter: keyof typeof frames
  src: string
  active: boolean
  paused: boolean
}>()
const frame = computed(() => frames[props.chapter])
const id = useId()
const head = useTemplateRef<SVGSVGElement>('head')
const ready = ref(false)
const bodyLoaded = ref(false)
const failed = ref(false)
const open = computed(() => props.chapter === 'hello' || props.chapter === 'contact')
const layout = computed(() => {
  const { size, chin, cut } = frame.value
  const [w, h] = props.chapter === 'me' ? [1199, 1312] : [1254, 1254]
  const top = chin[1] - (size * (open.value ? 852 : 844)) / 887
  const padding = Math.ceil(Math.max(0, -top + 3))
  const pct = (v: number) => v * 100 + '%'
  const clip = (points: string) =>
    'polygon(' +
    points
      .split(' ')
      .map((point) => {
        const [x, y] = point.split(',').map(Number)
        return pct(x / w) + ' ' + pct(y / h)
      })
      .join(',') +
    ')'
  return {
    frame: {
      aspectRatio: w + '/' + (h + padding),
      width: 'min(100cqw, ' + (100 * w) / (h + padding) + 'cqh)',
    },
    body: {
      height: pct(h / (h + padding)),
      clipPath: clip(cut + ' ' + w + ',0 ' + w + ',' + h + ' 0,' + h),
    },
    head: {
      width: pct(size / w),
      left: pct((chin[0] - (size * 488) / 887) / w),
      top: pct((top + padding) / (h + padding)),
    },
    front:
      'front' in frame.value
        ? { height: pct(h / (h + padding)), clipPath: clip(frame.value.front) }
        : null,
  }
})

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
  [() => props.active && !props.paused && ready.value, () => props.surface],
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
    const restingY = props.chapter === 'notes' ? 0.95 : props.chapter === 'work' ? 0.55 : 0
    let x = 0,
      y = restingY,
      eyeX = 0,
      eyeY = restingY,
      yaw = 0,
      pitch = 0
    let leadX = 0,
      leadY = 0
    let nextBlink = performance.now() + 2300 + Math.random() * 2500
    let relax = 0
    const wake = () => {
      clearTimeout(timer)
      if (!raf && !document.hidden) raf = requestAnimationFrame(step)
    }
    function step(now: number) {
      raf = 0
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000))
      last = now
      if (now > relax) {
        x = 0
        y = restingY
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
      const age = now - nextBlink
      const t = Math.max(0, Math.min(1, age < 88 ? age / 88 : 1 - (age - 109) / 143))
      closed.value = t * t * (3 - 2 * t)
      if (age >= 252) nextBlink = now + 2900 + Math.random() * 3700
      const nod = pitch * 0.133 + closed.value * 0.019
      if (surface) projected.value = surface.turn(yaw * 0.23, nod, open.value)
      else
        face.style.transform = `perspective(780px) translate3d(${yaw * 4.2}%,${nod * 20}%,0) rotateY(${yaw * 10}deg) rotateX(${-nod * 50}deg)`
      const moving =
        Math.abs(yaw - x) + Math.abs(pitch - y) + Math.abs(leadX - x) + Math.abs(leadY - y) > 0.001
      if (moving || now >= nextBlink) wake()
      else
        timer = window.setTimeout(
          wake,
          Math.max(1, Math.min(nextBlink, relax > now ? relax : Infinity) - now),
        )
    }
    function point(e: PointerEvent) {
      if (e.pointerType === 'touch') return
      const r = face.getBoundingClientRect()
      const limit = (n: number) => Math.max(-1, Math.min(1, n))
      x = Math.tanh((e.clientX - r.left - r.width * 0.56) / Math.max(180, innerWidth * 0.27))
      y = limit((e.clientY - r.top - r.height * 0.64) / Math.max(210, innerHeight * 0.45))
      relax = performance.now() + 2400
      wake()
    }
    function reset() {
      relax = 0
      if (document.hidden) {
        cancelAnimationFrame(raf)
        raf = 0
        clearTimeout(timer)
      } else wake()
    }
    window.addEventListener('pointermove', point)
    document.addEventListener('pointerleave', reset)
    document.addEventListener('visibilitychange', reset)
    if (surface) projected.value = surface.turn(0, 0, open.value)
    wake()
    cleanup(() => {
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
    class="portrait"
    :style="layout.frame"
    :class="{ loaded: bodyLoaded && (ready || failed) }"
    aria-hidden="true"
  >
    <img
      :src="src"
      @load="bodyLoaded = true"
      :fetchpriority="active ? 'high' : 'low'"
      :style="ready ? layout.body : undefined"
      alt=""
      draggable="false"
    />
    <span class="head" :style="layout.head">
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
    <img v-if="ready && layout.front" :src="src" :style="layout.front" alt="" draggable="false" />
  </span>
</template>
<style scoped>
.portrait {
  display: block;
  position: relative;
  pointer-events: none;
  user-select: none;
}
.portrait:not(.loaded) {
  visibility: hidden;
}
img,
.head {
  position: absolute;
  display: block;
}
img {
  width: 100%;
  bottom: 0;
  left: 0;
}
.head {
  aspect-ratio: 1;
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
