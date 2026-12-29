import { computed, onMounted, onUnmounted, ref, shallowRef, watch, type Ref } from 'vue'
// 原画像素坐标。下巴对准颈部，铅笔、手指与袖口单独放到眼镜前景。
const frames = {
  hello: {
    chin: [615, 441],
    size: 467,
    cut: '0,441 461,441 471,418 506,390 551,380 637,359 671,379 745,395 752,0',
  },
  work: {
    chin: [701, 312],
    size: 333,
    cut: '0,304 596,304 626,282 656,264 730,242 768,263 800,254 811,0',
  },
  notes: {
    chin: [649, 422],
    size: 448,
    cut: '0,421 472,407 486,397 500,390 521,388 536,378 555,358 616,348 710,321 749,338 784,320 794,0',
    front: '563,464 613,380 621,379 627,383 626,391 577,471',
  },
  me: {
    chin: [626, 337],
    size: 354,
    cut: '0,298 443,298 483,313 501,323 533,335 565,324 600,283 663,292 675,312 707,314 751,311 752,0',
    front:
      '414,334 433,298 454,280 467,274 494,252 519,232 524,230 526,234 520,242 491,272 488,279 501,293 506,309 498,316 460,341 430,352',
  },
  contact: {
    chin: [689, 380],
    size: 386,
    cut: '0,385 579,385 614,349 658,330 744,295 798,321 812,0',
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
  const loaded = ref(new Set<Chapter>())
  let raf = 0,
    last = 0
  function measure() {
    const parent = stage.value!.parentElement!
    const base = parent.getBoundingClientRect()
    const measured: Partial<Record<Chapter, Anchor>> = {}
    for (const key of keys) {
      const slot = parent.querySelector('.chapter.' + key + ' .figure')
      if (slot) measured[key] = poses[key].fit(slot.getBoundingClientRect(), base)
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
    if (props.paused || !props.active || document.hidden || !loaded.value.has(to.value)) return settle()
    if (raf || to.value === props.chapter || !loaded.value.has(props.chapter)) return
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
    [() => props.chapter, () => props.active, () => props.paused, () => loaded.value.has(props.chapter)],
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
  return { shot, position, phase, loaded }
}
