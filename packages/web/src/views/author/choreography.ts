import { computed, onMounted, onUnmounted, ref, shallowRef, watch, type Ref } from 'vue'
// 原画像素坐标。cut 沿耳机内沿和领口绕开原本歪斜的下巴，neck 是新颈部的左右边界。
const frames = {
  hello: {
    chin: [602, 406],
    size: 571,
    neck: [546, 657],
    cut: '0,441 461,441 470,419 485,408 505,397 522,392 530,395 536,410 538,425 561,426 574,431 586,440 597,453 606,471 616,472 631,470 646,464 650,446 659,428 651,415 646,393 643,374 674,376 702,382 726,393 746,407 752,0',
  },
  work: {
    chin: [688, 284],
    size: 447,
    neck: [650, 737],
    cut: '0,304 596,304 613,292 634,286 653,290 662,304 666,316 666,330 672,335 681,337 688,337 690,324 695,311 702,302 712,295 724,291 738,291 732,270 730,258 768,263 800,254 811,0',
  },
  notes: {
    chin: [641, 393],
    size: 566,
    neck: [588, 706],
    cut: '0,421 472,407 486,397 500,390 521,388 536,380 554,383 568,392 582,400 593,412 607,428 621,451 635,454 648,456 666,454 680,448 688,429 697,413 707,404 699,388 698,375 699,351 724,346 749,352 784,340 794,0',
    front: '563,464 613,380 621,379 627,383 626,391 577,471',
  },
  me: {
    chin: [615, 313],
    size: 468,
    neck: [577, 664],
    cut: '0,298 443,298 483,313 501,323 528,335 551,335 573,329 589,332 597,349 597,361 592,368 601,371 609,371 614,359 621,348 632,339 644,334 656,333 666,334 663,316 675,317 698,321 720,327 746,320 752,0',
    front:
      '414,334 433,298 454,280 467,274 494,252 519,232 524,230 526,234 520,242 491,272 488,279 501,293 506,309 498,316 460,341 430,352',
  },
  contact: {
    chin: [682, 352],
    size: 500,
    neck: [642, 735],
    cut: '0,385 579,385 609,361 625,354 647,354 659,370 666,390 681,402 691,418 702,419 713,416 713,401 715,384 721,367 735,354 748,350 742,329 741,313 753,307 798,321 812,0',
    front: '790,367 821,272 858,208 896,166 850,377 808,455',
  },
} as const

export type Chapter = keyof typeof frames
export const laughing = (chapter: Chapter) => chapter === 'hello' || chapter === 'contact'
const keys = Object.keys(frames) as Chapter[]
// All poses use the chin as their origin. One local unit is a 360px head.
export const headWidth = 360
function pose(key: Chapter) {
  const data = frames[key]
  const [w, h] = key === 'me' ? [1199, 1312] : [1254, 1254]
  const [cx, cy] = data.chin
  const k = headWidth / data.size
  const pad = Math.ceil(Math.max(0, (data.size * (laughing(key) ? 852 : 844)) / 887 - cy + 3))
  const clip = (points: string) =>
    'polygon(' +
    points
      .split(' ')
      .map((pair) => {
        const [x, y] = pair.split(',').map(Number)
        return (x / w) * 100 + '% ' + (y / h) * 100 + '%'
      })
      .join(',') +
    ')'
  const style = { width: w * k + 'px', height: h * k + 'px', left: -cx * k + 'px', top: -cy * k + 'px' }
  return {
    neck: { left: (data.neck[0] - cx) * k + 'px', width: (data.neck[1] - data.neck[0]) * k + 'px' },
    body: { ...style, clipPath: clip(data.cut + ' ' + w + ',0 ' + w + ',' + h + ' 0,' + h) },
    front: 'front' in data ? { ...style, clipPath: clip(data.front) } : undefined,
    fit(rect: DOMRect, base: DOMRect) {
      const ratio = Math.min(rect.width / w, rect.height / (h + pad))
      return {
        x: rect.left - base.left + rect.width / 2 + (cx - w / 2) * ratio,
        y: rect.top - base.top + rect.height / 2 + (cy + (pad - h) / 2) * ratio,
        width: data.size * ratio,
      }
    },
  }
}
export const poses = {
  hello: pose('hello'),
  work: pose('work'),
  notes: pose('notes'),
  me: pose('me'),
  contact: pose('contact'),
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}
type Anchor = { x: number; y: number; width: number }
export function sample(from: Chapter, to: Chapter, a: Anchor, b: Anchor, t: number) {
  // Keep the face in frame. A circular crop tightens around the glasses
  // before the outfit changes, then pulls out to the next full pose.
  const progress = smooth((t - 0.08) / 0.81)
  const travel = Math.sin(progress * Math.PI)
  const focus = smooth(1 - Math.abs(t - 0.48) / 0.39)
  const width = mix(a.width, b.width, progress) + Math.max(a.width, b.width) * 0.28 * focus
  const x = mix(a.x, b.x, progress)
  const y = mix(a.y, b.y, progress) + width * (0.63 * focus + 0.027 * Math.sin(t * Math.PI * 4) * travel)
  const key = t < 0.48 ? from : to
  const direction =
    Math.abs(b.x - a.x) > 15 ? Math.sign(b.x - a.x) : keys.indexOf(to) > keys.indexOf(from) ? 1 : -1
  const radius = 172 + 1280 * (1 - smooth(1.12 - Math.abs(t - 0.48) / 0.36)) ** 2
  const closeSmile =
    laughing(from) !== laughing(to) && laughing(key) ? smooth(1 - Math.abs(t - 0.48) / 0.19) : 0
  return { x, y, width, key, direction, travel, radius, closeSmile }
}

// The route and controls stay responsive. If another destination is requested
// mid-flight, finish the current movement faster and take only the latest one.
export function useJourney(
  stage: Ref<HTMLElement | null>,
  props: { chapter: Chapter; paused: boolean; active: boolean },
) {
  const anchors = shallowRef<Partial<Record<Chapter, Anchor>>>({})
  const from = ref(props.chapter),
    to = ref(props.chapter),
    phase = ref(1)
  const images = ref<Partial<Record<Chapter, 'ready' | 'failed'>>>({})
  let raf = 0,
    last = 0
  function measure() {
    const parent = stage.value!.parentElement!
    const base = parent.getBoundingClientRect()
    const measured: Partial<Record<Chapter, Anchor>> = {}
    for (const key of keys) {
      const slot = parent.querySelector('.chapter.' + key + ' .figure')
      if (!slot) continue
      const rect = slot.getBoundingClientRect()
      // 静态头像以画框中心定位，不使用全身原画的下巴锚点。
      measured[key] =
        images.value[key] === 'failed'
          ? {
              x: rect.left - base.left + rect.width / 2,
              y: rect.top - base.top + rect.height / 2,
              width: Math.min(rect.width, rect.height) * 0.72,
            }
          : poses[key].fit(rect, base)
    }
    anchors.value = measured
  }
  function settle() {
    cancelAnimationFrame(raf)
    raf = 0
    from.value = to.value = props.chapter
    phase.value = 1
  }
  function start() {
    // 新章节的正文已经切换。图片还没就绪时先归位，避免旧姿势盖住正文。
    if (
      props.paused ||
      !props.active ||
      document.hidden ||
      images.value[to.value] !== 'ready' ||
      images.value[props.chapter] !== 'ready'
    )
      return settle()
    if (raf || to.value === props.chapter) return
    from.value = to.value
    to.value = props.chapter
    phase.value = 0
    last = performance.now()
    raf = requestAnimationFrame(draw)
  }
  function draw(now: number) {
    const dt = Math.max(0, now - last)
    last = now
    phase.value = Math.min(1, phase.value + dt / (props.chapter === to.value ? 740 : 330))
    if (phase.value < 1) raf = requestAnimationFrame(draw)
    else {
      raf = 0
      start()
    }
  }
  const shot = computed(() => {
    const a = anchors.value[from.value],
      b = anchors.value[to.value]
    return a && b ? sample(from.value, to.value, a, b, phase.value) : null
  })
  const position = computed(() => {
    const s = shot.value
    if (!s) return
    return {
      transform: `translate(${s.x}px,${s.y}px) scale(${s.width / headWidth})`,
      '--radius': s.radius + 'px',
      '--glow': smooth((358 - s.radius) / 156),
      '--foreground': smooth((s.radius - 180) / 145),
      '--hover': mix(laughing(from.value) ? 1 : 0, laughing(to.value) ? 1 : 0, smooth(phase.value)),
    }
  })
  let observer: ResizeObserver
  onMounted(() => {
    measure()
    observer = new ResizeObserver(measure)
    const parent = stage.value!.parentElement!
    observer.observe(parent)
    parent.querySelectorAll('.figure').forEach((el) => observer.observe(el))
    document.addEventListener('visibilitychange', start)
  })
  watch(
    [() => props.chapter, () => props.active, () => props.paused, () => images.value[props.chapter]],
    () => {
      measure()
      start()
    },
    { flush: 'post' },
  )
  onUnmounted(() => {
    cancelAnimationFrame(raf)
    observer.disconnect()
    document.removeEventListener('visibilitychange', start)
  })
  return { shot, position, phase, images }
}
