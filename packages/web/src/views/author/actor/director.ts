import * as T from 'three'
import { group, V, workshop, type P } from './studio'
import { lighting } from './lighting'
import { portrait } from './portrait'
import { garment, hand, jacket, props, sneaker } from './tailor'
import { poses, type Chapter } from './poses'

const smooth = (t: number) => t * t * (3 - 2 * t)
const clamp = (t: number) => Math.max(0, Math.min(t, 1))
const mix = T.MathUtils.lerp
const arc = (t: number) => Math.sin(Math.PI * t)
const vector = (from: P, to: P, t: number) => V(from).lerp(V(to), t)
const rotation = (p: P) => new T.Quaternion().setFromEuler(new T.Euler(...p, 'ZXY'))
const blend = (a: P, b: P, t: number) => rotation(a).slerp(rotation(b), t)

export function actor(atlas: T.Texture) {
  const scene = new T.Scene()
  const shop = workshop()
  const root = group(scene)
  const body = group(root)
  jacket(shop, body)
  const pivot = group(body, 0, 1.954, 0)
  const { skull, gaze, blink, smile } = portrait(shop, pivot, atlas)
  skull.position.set(0, 0.894, 0.035)
  const items = props(shop, root)
  const arms = ([-1, 1] as const).map((side) => {
    const forearm = hand(shop, root, side)
    const sleeve = garment(shop, root, true)
    const leg = garment(shop, root, false)
    const shoe = sneaker(shop, root)
    const shoulder = shop.oval(root, shop.cloth, 0, 0, 0, 0.361, 0.368, 0.365)
    return { side, forearm, sleeve, leg, shoe, shoulder }
  })
  const eye = new T.Vector2(),
    head = new T.Vector2()
  const camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.1, 58)
  camera.position.set(0, 2.35, 25)
  camera.lookAt(0, 0, 0)
  const occlude = (index: number, obj: T.Object3D, r: number) => {
    const pt = obj.getWorldPosition(new T.Vector3()).applyMatrix4(camera.matrixWorldInverse)
    shop.shadows[index].set(pt.x, pt.y, pt.z, r)
  }
  function pose(from: Chapter, to: Chapter, phase: number, time: number, aim: T.Vector2, dt: number) {
    const a = poses[from],
      b = poses[to]
    const t = smooth(phase)
    const lift = arc(t)
    const reach = smooth(clamp((phase - 0.075) / 0.925))
    const legTime = smooth(clamp((phase - 0.11) / 0.89))
    const bob = Math.sin(time * 2.13)
    const weight = (key: Chapter) => mix(Number(key === from), Number(key === to), t)
    const flying = 1 - weight('work') - weight('me')
    const breath = 0.018 * Math.sin(time * 2.44)
    const frame = vector(a.frame, b.frame, t)
    root.position.y = -frame.z + flying * 0.047 * bob + 0.12 * lift
    root.rotation.y = -0.076 * weight('work') + 0.107 * weight('contact') + 0.046 * lift
    body.position.y = breath
    body.quaternion.copy(blend(a.lean, b.lean, t))
    body.rotation.x += 0.07 * Math.sin(2 * Math.PI * t)
    body.updateMatrix()
    const focus = vector(a.focus, b.focus, t)
    const tx = T.MathUtils.clamp(aim.x + focus.x, -1, 1),
      ty = T.MathUtils.clamp(aim.y + focus.y, -1, 1)
    const target = new T.Vector2(tx, ty)
    eye.lerp(target, 1 - Math.exp(-dt * 13))
    head.lerp(target, 1 - Math.exp(-dt * 4.7))
    gaze.copy(eye)
    smile.value = weight('hello') + weight('contact')
    const look = vector(a.look, b.look, t)
    pivot.rotation.set(
      look.x - head.y * 0.082 + 0.035 * lift + breath * 0.48,
      look.y + head.x * 0.138,
      -body.rotation.z + 0.014 * arc(2 * t),
    )
    const close = (age: number) => smooth(clamp(1 - Math.abs(age) / (age < 0 ? 0.085 : 0.132)))
    const cycle = time % 10.72
    const shutter = Math.max(
      close(cycle - 3.44),
      close(cycle - 7.89),
      close(cycle - 8.22) * 0.78,
      close((phase - 0.412) * 0.98),
    )
    blink.setScalar(shutter)
    for (const [i, { side, forearm, sleeve, leg, shoe, shoulder }] of arms.entries()) {
      const key = side < 0 ? 'left' : 'right'
      const start = a[key],
        end = b[key]
      const knee = vector(start.knee, end.knee, legTime)
      const ankle = vector(start.ankle, end.ankle, legTime)
      knee.x += side * lift * 0.09
      ankle.x += side * lift * 0.25
      ankle.y += lift * 0.15 + weight('contact') * 0.105 * Math.cos(time * 2.6 + i * 3)
      ankle.z +=
        lift * (i === 0 ? 0.643 : 0.055) + weight('contact') * 0.081 * Math.sin(time * 2.6 + i * 3)
      const hip = new T.Vector3(side * 0.458, 0, -0.104)
      shoe.position.copy(ankle)
      shoe.quaternion.copy(blend(start.boot, end.boot, legTime))
      shoe.rotation.x += 0.212 * lift + 0.035 * flying * Math.sin(time * 2.5 + i)
      leg(hip, knee, ankle.clone().lerp(knee, 0.085))
      const elbow = vector(start.elbow, end.elbow, reach)
      const wrist = vector(start.wrist, end.wrist, reach)
      const wave = side > 0 ? weight('contact') + 0.75 * weight('hello') : weight('me')
      const motion = wave * (0.5 + 0.5 * Math.cos(time * 1.16)) ** 4 * Math.sin(time * 7.5)
      wrist.x += side * (lift * 0.351 + motion * 0.123)
      wrist.y +=
        0.153 * lift +
        weight('work') * 0.035 * Math.sin(time * 9 + i * 3) +
        weight('hello') * (i ? 0.058 * bob : 0)
      wrist.z += 0.345 * lift
      elbow.x += side * 0.402 * lift
      elbow.y += 0.072 * lift + breath
      shoulder.position.set(0.852 * side, 1.409, 0.003).applyMatrix4(body.matrix)
      const cuff = wrist.clone().lerp(elbow, 0.036)
      sleeve(shoulder.position, elbow, cuff)
      forearm.wrist.position.copy(wrist)
      forearm.wrist.quaternion.copy(blend(start.palm, end.palm, reach))
      forearm.wrist.rotation.z -= motion * 0.206 + side * 0.1 * lift
      forearm.curl(
        mix(start.curl, end.curl, reach) + weight('work') * Math.sin(time * 9 + i * 3) * 0.092,
      )
    }
    for (const [item, chapter] of [
      [items.laptop, 'work'],
      [items.keyboard, 'work'],
      [items.plane, 'contact'],
      [items.book, 'notes'],
    ] as const) {
      const amount = smooth(clamp((weight(chapter) - 0.45) / 0.55))
      item.visible = amount > 0.001
      item.scale.setScalar(Math.max(0.001, amount))
      item.rotation.z = -0.115 * (1 - amount)
    }
    items.keyboard.position.y = -0.93 - 1.244 * (1 - items.keyboard.scale.x)
    items.plane.position.y = -0.452 - 1.12 * (1 - items.plane.scale.x)
    items.laptop.position.y = 0.506 - 0.398 * (1 - items.laptop.scale.x)
    items.book.position.y = 1.049 + 0.015 * bob - 0.38 * lift
    items.book.rotation.x = -0.204 + 0.026 * bob
    items.plane.rotation.z += 0.037 * Math.sin(time * 1.62)
    camera.updateMatrixWorld()
    occlude(0, skull, 0.896)
    occlude(1, arms[0].forearm.wrist, 0.33)
    occlude(2, arms[1].forearm.wrist, 0.33)
    occlude(3, body, 0.66)
    return frame
  }
  function dispose() {
    const resources = new Set<T.Material | T.BufferGeometry>()
    scene.traverse((node) => {
      if (node instanceof T.Mesh) {
        resources.add(node.geometry)
        resources.add(node.material)
      }
    })
    resources.forEach((resource) => resource.dispose())
    atlas.dispose()
  }
  return { scene, camera, skull, pose, dispose }
}

export function play(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  initial: Chapter,
  paused: boolean,
  onFrame: () => void,
  hidden: boolean,
) {
  const stage = canvas.parentElement!
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    depth: false,
    powerPreference: 'low-power',
  })
  const atlas = new T.Texture(image)
  atlas.needsUpdate = true
  const rig = actor(atlas)
  const light = lighting(renderer)
  const { scene, camera } = rig
  let from = initial,
    to = initial,
    next = initial,
    phase = 1,
    time = 0,
    last = 0,
    raf = 0
  let w = 0,
    h = 0,
    x = 0,
    y = 0,
    scale = 0
  let active = !hidden
  const aim = new T.Vector2()
  let pointerAt = -Infinity
  const framing = { x: 0, y: 0, w: 0, h: 0 }
  const measure = () => {
    const target = stage.querySelector<HTMLElement>('.chapter.' + next + ' .figure')!
    const bounds = canvas.getBoundingClientRect()
    const rect = target.getBoundingClientRect()
    framing.x = rect.left + rect.width / 2 - bounds.left
    framing.y = rect.top + rect.height / 2 - bounds.top
    framing.w = rect.width
    framing.h = rect.height
  }
  let first = true
  function draw(now: number) {
    if (abort.signal.aborted || !active || document.hidden || !w || !h) return
    const dt = Math.min(0.25, Math.max(0, (now - last) / 1000))
    last = now
    if (!paused) time += dt
    if (time - pointerAt > 1.8 || paused) aim.set(0, 0)
    if (paused) {
      from = to = next
      phase = 1
    }
    if (next === from && from !== to && phase < 1) {
      const lastTo = to
      to = from
      from = lastTo
      phase = 1 - phase
    }
    if (phase === 1 && next !== to) {
      from = to
      to = next
      phase = 0
    }
    phase = Math.min(1, phase + dt / (next === to ? 0.84 : 0.31))
    // 原本首帧和首次尺寸通知各推进一次静态视线。合并绘制时保留同样的指数插值终点。
    const gazeStep = paused && first ? 2 : first || paused ? 1 : dt
    const shot = rig.pose(from, to, phase, paused ? 0 : time, aim, gazeStep)
    const k = first || paused ? 1 : 1 - Math.exp(-8 * dt)
    x = mix(x, framing.x, k)
    y = mix(y, framing.y, k)
    scale = mix(scale, Math.min(framing.w / shot.y, framing.h / shot.x), k)
    if (scale > 0) {
      camera.left = -x / scale
      camera.right = (w - x) / scale
      camera.top = y / scale
      camera.bottom = (y - h) / scale
      camera.updateProjectionMatrix()
      light.render(scene, camera, scale, x, w, h, rig.skull)
      if (first) {
        first = false
        onFrame()
      }
    }
    if (active && !paused && !document.hidden) raf = requestAnimationFrame(draw)
  }
  function update() {
    cancelAnimationFrame(raf)
    if (active && w && h && !document.hidden) draw(performance.now())
  }
  let dpr = 0
  function resize() {
    if (abort.signal.aborted) return
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) {
      w = h = 0
      cancelAnimationFrame(raf)
      return
    }
    const ratio = Math.min(
      2,
      Math.max(1.18, window.devicePixelRatio),
      Math.sqrt(1780000 / (width * height)),
    )
    if (width === w && height === h && ratio === dpr && !first) return
    w = width
    h = height
    dpr = ratio
    renderer.setDrawingBufferSize(w, h, dpr)
    measure()
    update()
  }
  function track(e: PointerEvent) {
    if (!active || paused || e.pointerType === 'touch') return
    const r = canvas.getBoundingClientRect()
    aim.set(
      (e.clientX - r.left - x) / Math.max(w * 0.31, 1),
      (y - scale * 1.42 - e.clientY + r.top) / Math.max(h * 0.32, 1),
    )
    pointerAt = time
  }
  const observer = new ResizeObserver(resize)
  const abort = new AbortController()
  const options = { signal: abort.signal }
  function dispose() {
    if (abort.signal.aborted) return
    abort.abort()
    observer.disconnect()
    cancelAnimationFrame(raf)
    rig.dispose()
    light.dispose()
    renderer.dispose()
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss()
  }
  try {
    observer.observe(canvas)
    document.addEventListener('visibilitychange', update, options)
    window.addEventListener('pointermove', track, options)
    resize()
  } catch (error) {
    dispose()
    throw error
  }
  return {
    change(chapter: Chapter, still: boolean, hidden: boolean) {
      const running = active && !paused
      next = chapter
      active = !hidden
      paused = still
      if (hidden) {
        from = to = chapter
        phase = 1
        cancelAnimationFrame(raf)
        return
      }
      measure()
      // 播放中已有下一帧。快速切章只更新目标，避免在事件处理器里重复绘制。
      if (!running || still) update()
    },
    dispose,
  }
}
