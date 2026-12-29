import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

type Point = [number, number, number]
type Paint = string | T.MeshStandardMaterial
const tau = Math.PI * 2
const skin = '#ffca9e',
  hair = '#41231d',
  ink = '#26181a',
  white = '#fff8ea',
  pants = '#39333b'
function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const o = new T.Group()
  parent.add(o)
  o.position.set(x, y, z)
  return o
}

function sculpt(root: T.Group) {
  const palette = new Map<string, T.MeshStandardMaterial>()
  const sphere = new T.SphereGeometry(1, 32, 24)
  function mesh(p: T.Object3D, g: T.BufferGeometry, c: Paint, x = 0, y = 0, z = 0) {
    if (typeof c === 'string') {
      if (!palette.has(c)) palette.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.57 }))
      c = palette.get(c)!
    }
    const obj = new T.Mesh(g, c)
    obj.position.set(x, y, z)
    p.add(obj)
    return obj
  }
  function oval(p: T.Object3D, c: Paint, x: number, y: number, z: number, w: number, h = w, d = w) {
    const obj = mesh(p, sphere, c, x, y, z)
    obj.scale.set(w, h, d)
    return obj
  }
  function box(
    p: T.Object3D,
    c: Paint,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
  ) {
    return mesh(p, new RoundedBoxGeometry(w, h, d, 4, r), c, x, y, z)
  }
  function line(p: T.Object3D, c: Paint, r: number, ...path: Point[]) {
    return mesh(
      p,
      new T.TubeGeometry(new T.CatmullRomCurve3(path.map((v) => new T.Vector3(...v))), 32, r, 8),
      c,
    )
  }
  // Shape each hair lock along a curved spine with a tapered, elliptical section.
  function strand(parent: T.Group, c: string, r: number, path: Point[]) {
    const curve = new T.CatmullRomCurve3(path.map((v) => new T.Vector3(...v)))
    const g = new T.TubeGeometry(curve, 24, r, 12)
    const a = g.getAttribute('position')
    for (let i = 0; i <= 24; i++) {
      const u = i / 24,
        center = curve.getPointAt(u)
      const size = 0.008 + Math.pow(Math.sin(Math.PI * u), 0.52) * (1.4 - u)
      for (let j = 0; j <= 12; j++) {
        const idx = i * 13 + j
        a.setXYZ(
          idx,
          center.x + (a.getX(idx) - center.x) * size,
          center.y + (a.getY(idx) - center.y) * size,
          center.z + (a.getZ(idx) - center.z) * size * 0.74,
        )
      }
    }
    g.computeVertexNormals()
    mesh(parent, g, c)
  }
  const cloth = document.createElement('canvas')
  cloth.width = cloth.height = 128
  const brush = cloth.getContext('2d')!
  brush.fillStyle = '#fff0d9'
  brush.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 2; i++) {
    brush.fillStyle = '#54454877'
    brush.fillRect(0, 25, 128, 48)
    brush.fillStyle = '#755141aa'
    brush.fillRect(0, 9, 128, 3)
    brush.fillStyle = '#fff7e7'
    brush.fillRect(0, 38, 128, 3)
    brush.transform(0, 1, 1, 0, 0, 0)
  }
  const check = new T.CanvasTexture(cloth)
  check.wrapS = check.wrapT = T.RepeatWrapping
  check.repeat.set(2, 2)
  check.colorSpace = T.SRGBColorSpace
  const flannel = new T.MeshStandardMaterial({ map: check, roughness: 1 })
  const body = group(root, 0, -0.51)
  const head = group(body, 0, 1.18, 0)
  const eyes: T.Group[] = []
  const metal = new T.MeshStandardMaterial({ color: '#928783', roughness: 0.27, metalness: 0.34 })
  const dark = '#292538'
  oval(head, skin, 0, 0, 0, 0.97, 0.88, 0.87)
  oval(head, hair, 0, 0.27, -0.19, 1.055, 1, 0.96)
  oval(head, skin, 0, -0.28, 0.826, 0.046, 0.04, 0.042)
  line(head, '#803b2c', 0.016, [-0.156, -0.427, 0.76], [0, -0.468, 0.748], [0.156, -0.427, 0.76])
  line(head, metal, 0.022, [-0.11, -0.083, 0.947], [0, -0.052, 0.963], [0.11, -0.083, 0.947])
  for (const s of [-1, 1]) {
    oval(head, skin, s * 0.939, -0.15, 0.08, 0.17, 0.216, 0.14)
    oval(head, '#f7a17f', s * 0.984, -0.15, 0.194, 0.075, 0.12, 0.032)
    const side = group(head)
    side.scale.x = s
    const lock = (c: string, r: number, ...points: Point[]) => strand(side, c, r, points)
    const eye = group(side, 0.386, -0.126, 0.806)
    eye.rotation.y = 0.38
    eyes.push(eye)
    oval(eye, '#fff7ea', 0, 0, 0, 0.206, 0.19, 0.053)
    oval(eye, '#542819', -0.017, 0.001, 0.032, 0.14, 0.18, 0.046)
    oval(eye, ink, -0.018, 0.026, 0.06, 0.115, 0.144, 0.037)
    oval(eye, '#ffffff', 0.034, 0.099, 0.097, 0.043)
    oval(eye, '#ffda9d', -0.069, -0.067, 0.091, 0.02)
    line(
      eye,
      ink,
      0.024,
      [-0.19, 0.051, 0.008],
      [-0.09, 0.16, 0.044],
      [0.049, 0.18, 0.032],
      [0.187, 0.089, 0],
      [0.217, 0.118, 0],
    )
    line(side, hair, 0.025, [0.24, 0.217, 0.838], [0.39, 0.252, 0.78], [0.525, 0.228, 0.706])
    oval(side, '#ffab90', 0.559, -0.326, 0.626, 0.096, 0.045, 0.037).rotation.y = 0.68
    const rim = group(side, 0.408, -0.112, 0.88)
    rim.rotation.y = 0.21
    const points: Point[] = []
    for (let k = 0; k <= 36; k++) {
      const ease = (v: number) => Math.sign(v) * Math.abs(v) ** 0.63
      points.push([0.337 * ease(Math.cos((tau * k) / 36)), 0.25 * ease(Math.sin((tau * k) / 36)), 0])
    }
    line(rim, metal, 0.022, ...points)
    line(side, metal, 0.022, [0.74, -0.07, 0.811], [0.864, -0.045, 0.72], [0.98, -0.02, 0.1])
    // layered sideburns and swept fringe
    for (let k = 0; k < 6; k++) {
      const angle = k * 0.42
      oval(
        side,
        k % 2 ? hair : '#49251e',
        0.92 * Math.cos(angle),
        0.32,
        -0.12 + 0.88 * Math.sin(-angle),
        0.205,
        0.57,
        0.235,
      ).rotation.z = 0.21
    }
    lock(
      '#492820',
      0.23,
      [0.03, 0.86, 0.53],
      [0.38, 1, 0.62],
      [0.84, 0.66, 0.52],
      [1, 0.24, 0.28],
      [1.14, 0.12, 0.21],
    )
    lock(
      '#5d3529',
      0.175,
      [0.02, 0.78, 0.77],
      [0.41, 0.89, 0.75],
      [0.78, 0.53, 0.69],
      [1.16, 0.43, 0.32],
    )
    lock(
      '#45241e',
      0.18,
      [0.04, 0.91, 0.66],
      [0.38, 0.74, 0.84],
      [0.64, 0.32, 0.739],
      [0.87, 0.02, 0.472],
    )
    lock(
      '#553027',
      0.147,
      [0.02, 0.93, 0.61],
      [0.18, 0.75, 0.865],
      [0.27, 0.444, 0.9],
      [0.523, 0.273, 0.779],
    )
    lock(
      '#633b2a',
      0.088,
      [0.03, 0.865, 0.832],
      [0.35, 1.092, 0.54],
      [0.72, 0.942, 0.476],
      [0.94, 1.015, 0.32],
    )
    // flannel coat, T-shirt, headphones
    box(body, flannel, s * 0.404, -0.24, 0, 0.475, 1.06, 0.81, 0.16).rotation.z = s * 0.06
    oval(body, dark, s * 0.38, 0.173, 0.422, 0.184, 0.217, 0.16)
    oval(body, '#667cde', s * 0.388, 0.17, 0.49, 0.163, 0.184, 0.116)
    oval(body, '#353340', s * 0.397, 0.165, 0.53, 0.149, 0.162, 0.107)
    const leg = group(body, s * 0.35, -0.765, 0)
    leg.rotation.z = 0.115 * s
    box(leg, pants, 0, -0.28, 0, 0.56, 0.92, 0.7, 0.21)
    box(leg, white, 0, -0.754, 0.16, 0.56, 0.375, 0.88, 0.162)
    box(leg, '#e3cdb3', 0, -0.897, 0.16, 0.586, 0.143, 0.939, 0.07)
    for (const y of [-0.66, -0.59])
      line(leg, 'white', 0.02, [-0.135, y, 0.443], [0, y + 0.025, 0.467], [0.135, y, 0.443])
  }
  strand(head, '#402019', 0.093, [
    [0.1, 0.91, 0],
    [-0.14, 0.78, 0.846],
    [-0.104, 0.502, 0.925],
    [0.048, 0.257, 0.901],
  ])
  strand(head, hair, 0.055, [
    [0.06, 1.119, 0.13],
    [0.24, 1.41, 0.029],
    [0.54, 1.445, -0.02],
    [0.76, 1.353, 0.045],
  ])
  box(body, '#24202a', 0, -0.249, 0, 1.08, 1.12, 0.751, 0.21)
  const pin = new T.Shape()
  pin.moveTo(0, 0.122)
  pin.lineTo(-0.094, -0.01)
  pin.lineTo(-0.013, -0.01)
  pin.lineTo(-0.047, -0.14)
  pin.lineTo(0.089, 0.029)
  pin.lineTo(0.015, 0.029)
  pin.lineTo(0.075, 0.122)
  mesh(
    body,
    new T.ExtrudeGeometry(pin, {
      depth: 0.026,
      bevelSize: 0.008,
      bevelThickness: 0.01,
      bevelSegments: 2,
    }),
    '#ffbd00',
    0.4,
    -0.255,
    0.417,
  )
  const arm = group(body, -0.63, 0.016, 0)
  const sleeve = (p: T.Group) => box(p, flannel, 0, -0.29, 0, 0.409, 0.884, 0.582, 0.19)
  sleeve(arm)
  oval(arm, skin, 0, -0.784, 0, 0.183, 0.221, 0.15)
  arm.rotation.z = -0.24
  const wave = group(body, 0.647, -0.01, 0)
  sleeve(wave)
  oval(wave, skin, 0, -0.77, 0, 0.17, 0.192, 0.12)
  for (let j = 0; j < 4; j++) {
    oval(
      wave,
      skin,
      (j - 1.5) * 0.084,
      -0.946,
      0,
      0.045,
      0.134 - 0.016 * Math.abs(j - 1.6),
      0.049,
    ).rotation.z = (j - 1.5) * 0.127
  }
  oval(wave, skin, -0.152, -0.794, 0.03, 0.081, 0.12, 0.08).rotation.z = -0.56
  return { body, head, wave, eyes, check }
}

export function mountToy(canvas: HTMLCanvasElement, paused: boolean) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.1, 35)
  camera.position.set(0, 0.52, 9)
  camera.lookAt(0, 0, 0)
  const root = group(scene)
  const { body, head, wave, eyes, check } = sculpt(root)
  scene.add(new T.HemisphereLight(0xfff6eb, 0xffdfdc, 1.76))
  for (const [x, y, z, power] of [
    [-4, 6, 4, 2.07],
    [5, 3, -4, 3.9],
    [3, 1, 5, 0.56],
  ]) {
    const light = new T.DirectionalLight(0xfff4ed, power)
    light.position.set(x, y, z)
    scene.add(light)
  }
  let active = true
  const abort = new AbortController()
  let target = -0.25,
    last = 0,
    startX = 0,
    startYaw = 0,
    drag = false,
    peek = 0,
    t = 0,
    raf = 0,
    waveAt = 0
  function render() {
    if (!active || document.hidden || abort.signal.aborted) return
    const now = performance.now()
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!paused) t += dt
    root.rotation.y += (target - root.rotation.y) * (paused ? 1 : 1 - Math.exp(-dt * 10))
    body.position.y = -0.51 + 0.024 * Math.sin(t * 2.9)
    head.rotation.y = 0.18 * peek
    head.rotation.z = 0.045 * Math.sin(t * 4) * Math.max(0, 1 - (t - waveAt))
    const elapsed = t - waveAt
    wave.rotation.z = 2.19 + 0.31 * Math.sin(elapsed * 11) * Math.max(0, 1 - elapsed / 2)
    const blink = Math.min(1, 0.05 + Math.abs((t % 3.6) - 3.36) * 12)
    for (const eye of eyes) eye.scale.y = blink
    renderer.render(scene, camera)
  }
  function frame() {
    if (!active || document.hidden || abort.signal.aborted) return
    render()
    raf = requestAnimationFrame(frame)
  }
  function update() {
    cancelAnimationFrame(raf)
    if (!active || document.hidden || abort.signal.aborted) return
    if (paused) render()
    else frame()
  }
  let width = 0,
    height = 0,
    dpr = 0
  function resize() {
    if (!active || abort.signal.aborted) return
    const { clientWidth: w, clientHeight: h } = canvas
    const ratio = Math.min(2, window.devicePixelRatio)
    if (!w || !h || (w === width && h === height && ratio === dpr)) return
    width = w
    height = h
    dpr = ratio
    renderer.setDrawingBufferSize(w, h, ratio)
    const v = Math.max(2.57, (2.15 * h) / w)
    camera.top = v
    camera.bottom = -v
    camera.right = (v * w) / h
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    return true
  }
  const size = new ResizeObserver(() => {
    if (resize()) update()
  })
  size.observe(canvas)
  const options = { signal: abort.signal }
  document.addEventListener('visibilitychange', update, options)
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      canvas.setPointerCapture(e.pointerId)
      drag = true
      startX = e.clientX
      startYaw = target = root.rotation.y
    },
    options,
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      peek = (e.offsetX / canvas.clientWidth - 0.5) * 2
      if (drag) target = startYaw + ((e.clientX - startX) * tau) / canvas.clientWidth
      if (paused) render()
    },
    options,
  )
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (Math.abs(e.clientX - startX) < 6) {
        waveAt = t
        target = Math.round(target / tau) * tau - 0.25
      }
      drag = false
      if (paused) render()
    },
    options,
  )
  canvas.addEventListener('lostpointercapture', () => (drag = false), options)
  canvas.addEventListener(
    'keydown',
    (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
      e.preventDefault()
      target += e.key === 'ArrowLeft' ? -0.35 : 0.35
      if (paused) render()
    },
    options,
  )
  const controls = {
    setActive(value: boolean) {
      if (active === value) return
      active = value
      if (!active) {
        cancelAnimationFrame(raf)
        drag = false
        return
      }
      // 与首次打开的镜头和挥手动作一致，不延续上一次拖动。
      target = -0.25
      root.rotation.y = peek = t = waveAt = last = 0
      resize()
      update()
    },
    pause(value: boolean) {
      paused = value
      update()
    },
    turn() {
      target += paused ? tau / 4 : tau
      waveAt = t
      update()
    },
    dispose() {
      if (abort.signal.aborted) return
      abort.abort()
      size.disconnect()
      cancelAnimationFrame(raf)
      const resources = new Set<T.BufferGeometry | T.Material>()
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          resources.add(obj.geometry)
          resources.add(obj.material)
        }
      })
      resources.forEach((r) => r.dispose())
      check.dispose()
      renderer.dispose()
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss()
    },
  }
  try {
    resize()
    update()
  } catch (error) {
    controls.dispose()
    throw error
  }
  return controls
}
