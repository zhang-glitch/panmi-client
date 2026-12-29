import * as T from 'three'
import { curve, group, mesh, patch, V, type P, type Shop } from './studio'

const tau = Math.PI * 2
function bolt(parent: T.Group, s: Shop, x: number, y: number, z: number, k = 1) {
  const mark = new T.Shape()
  mark.moveTo(0.079, 0.155)
  for (const [u, v] of [
    [-0.054, 0.14],
    [-0.12, -0.027],
    [-0.028, -0.025],
    [-0.075, -0.178],
    [0.116, 0.049],
    [0.023, 0.039],
  ])
    mark.lineTo(u, v)
  mark.closePath()
  const pin = group(parent, x, y, z)
  pin.scale.setScalar(k)
  for (const [tint, w, d] of [
    ['#362921', 0.018, 0.01],
    ['#ffbd00', 0.007, 0.029],
  ] as const)
    mesh(
      pin,
      new T.ExtrudeGeometry(mark, { depth: d, bevelSegments: 2, bevelThickness: w, bevelSize: w }),
      s.paint(tint),
    )
  return pin
}

export function jacket(s: Shop, body: T.Group) {
  const { oval, block, paint, cloth, skin, ink } = s
  oval(body, skin, 0, 1.85, -0.093, 0.286, 0.417, 0.252)
  oval(body, s.denim, 0, -0.135, 0, 0.885, 0.485, 0.414)
  oval(body, ink, 0, 0.85, -0.095, 0.941, 1.04, 0.575)
  oval(body, ink, 0, 0.15, 0, 0.848, 0.404, 0.52)
  // Sew separate, open front panels over the T-shirt.
  for (const side of [-1, 1]) {
    const panel = group(body)
    panel.scale.x = side
    const { g, pos, uv } = patch(40, 52)
    const seam: P[] = []
    for (let j = 0; j <= 52; j++) {
      const f = j / 52
      const y = 1.88 - f * 2.11 + 0.084 * Math.cos(f * 6)
      const w = 1.058 - 0.405 * Math.exp(-f * 17) - 0.062 * Math.sin(f * 4.7)
      const cut = 0.248 + 0.139 * Math.cos(f * 5.6) + 0.065 * f
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * 3.18
        const k = i + j * 41
        const x = cut * Math.exp(-a * 2) + Math.sin(a) * w
        const z =
          0.621 * Math.cos(a) * (0.99 - 0.32 * Math.exp(-f * 15)) +
          0.014 * Math.cos(a * 17 + f * 4) +
          0.044 * Math.sin(f * 18 + a * 3) * f * f
        pos.setXYZ(k, x, y - 0.218 * Math.sin(a) * Math.exp(-f * 13), z)
        uv.setXY(k, a * 1.8, y * 2.03)
        if (i === 0) seam.push([x, y, z])
      }
    }
    g.computeVertexNormals()
    cloth.side = T.DoubleSide
    mesh(panel, g, cloth)
    curve(panel, paint('#e6c6ae'), 0.014, seam)
    for (let i = 8; i <= 50; i += 10) {
      const [x, y, z] = seam[i]
      oval(
        panel,
        paint(side < 0 ? '#5d4b45' : '#997465'),
        x + 0.054,
        y,
        z + 0.023,
        side < 0 ? 0.042 : 0.009,
        0.042,
        0.017,
      )
      if (side < 0) oval(panel, paint('#bca18b'), x + 0.054, y, z + 0.04, 0.017, 0.017, 0.006)
    }
    const collar = block(panel, cloth, 0.435, 1.66, 0.432, 0.46, 0.43, 0.139, 0.051)
    collar.rotation.set(0.34, 0.22, 0.36)
    const cup = group(panel, 0.443, 1.617, 0.585)
    cup.rotation.set(-0.17, 0.5, -0.13)
    oval(cup, paint('#18151b'), 0, 0, -0.068, 0.283, 0.339, 0.177)
    oval(cup, paint('#423e4b'), 0, 0, 0.052, 0.281, 0.344, 0.193)
    oval(cup, paint('#4266ef'), 0, 0, 0.115, 0.263, 0.322, 0.16)
    oval(cup, paint('#2e2b38'), 0, 0, 0.166, 0.245, 0.303, 0.137)
    oval(cup, paint('#474350'), 0, 0, 0.233, 0.197, 0.245, 0.08)
    curve(panel, ink, 0.068, [
      [0.43, 1.72, 0.457],
      [0.636, 1.768, 0.01],
      [0.518, 1.853, -0.319],
      [0, 1.822, -0.495],
    ])
  }
  bolt(body, s, 0.596, 1.062, 0.53, 0.9).rotation.y = 0.52
  curve(body, paint('#b39686'), 0.011, [
    [0.45, 0.754, 0.574],
    [0.62, 0.741, 0.511],
    [0.805, 0.72, 0.381],
  ])
}

// Sweep each sleeve and trouser leg along the articulated limb. A parallel
// transported frame avoids a twist when a hand passes in front of the body.
export function garment(s: Shop, parent: T.Group, sleeve: boolean) {
  const rows = 46,
    cols = 32
  const { g, pos, uv } = patch(cols, rows)
  const obj = mesh(parent, g, sleeve ? s.cloth : s.denim)
  obj.frustumCulled = false
  // 褶皱在衣料上的位置固定。预存各截面的局部坐标，动画时只变换到骨架坐标。
  const radius = sleeve ? 0.346 : 0.471
  const cuff = sleeve ? 0.84 : 0.93
  const offsets = new Float64Array(pos.count * 2)
  for (let j = 0; j <= rows; j++) {
    const t = j / rows
    const pinch = Math.exp(-(((t - 0.59) * 7) ** 2))
    const shape =
      t < cuff ? 1 + 0.14 * Math.sin(t * 3.55) + 0.053 * Math.cos(t * 24) * pinch : sleeve ? 0.78 : 0.95
    for (let i = 0; i <= cols; i++) {
      const k = j * (cols + 1) + i
      const sn = Math.sin((i * tau) / cols)
      const cs = Math.cos((i * tau) / cols)
      const fold =
        t < cuff
          ? 0.023 * Math.sin(t * 47 + cs * 4 + sn * 3) * (0.36 + pinch) +
            0.028 * Math.cos(t * 17 + sn * 4) * t
          : 0
      const r = radius * shape + fold
      offsets[2 * k] = -sn * r
      offsets[2 * k + 1] = cs * r
      uv.setXY(k, (i / cols) * (sleeve ? 4.4 : 1), t * 5)
    }
  }
  pos.setUsage(T.DynamicDrawUsage)
  const thread = new T.Vector3(),
    tangent = new T.Vector3(),
    across = new T.Vector3(),
    axis = new T.Vector3()
  const center = new T.Vector3(),
    v = new T.Vector3()
  const path = new T.CatmullRomCurve3([new T.Vector3(), new T.Vector3(), new T.Vector3()])
  const previous = new T.Vector3()
  const hem = new T.Mesh(
    new T.TorusGeometry(1, 0.052, 8, 36),
    sleeve ? s.paint('#c7a792') : s.paint('#52454f'),
  )
  parent.add(hem)
  const inset = s.oval(parent, sleeve ? s.paint('#846658') : s.ink, 0, 0, 0, 1)
  const forward = new T.Vector3(0, 0, 1)
  return (start: T.Vector3, joint: T.Vector3, end: T.Vector3) => {
    // 整体漂浮和旋转由父节点完成，关节未动时复用几何体及 GPU 缓冲。
    if (path.points[0].equals(start) && path.points[1].equals(joint) && path.points[2].equals(end))
      return
    path.points[0].copy(start)
    path.points[1].copy(joint)
    path.points[2].copy(end)
    thread.set(1, 0, 0)
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      path.getPoint(t, center)
      // 与 Curve.getTangent 相同的中心差分，复用向量避免每圈分配两个临时对象。
      path.getPoint(Math.max(0, t - 0.0001), previous)
      path
        .getPoint(Math.min(1, t + 0.0001), tangent)
        .sub(previous)
        .normalize()
      axis.crossVectors(tangent, thread).normalize()
      across.crossVectors(axis, tangent).normalize()
      thread.copy(across)
      for (let i = 0; i <= cols; i++) {
        const k = j * (cols + 1) + i
        v.copy(center)
          .addScaledVector(across, offsets[2 * k])
          .addScaledVector(axis, offsets[2 * k + 1])
        pos.setXYZ(k, v.x, v.y, v.z)
      }
    }
    pos.needsUpdate = true
    g.computeVertexNormals()
    const r = radius * (sleeve ? 0.78 : 0.96)
    hem.scale.setScalar(r)
    hem.position.copy(end)
    hem.quaternion.setFromUnitVectors(forward, tangent)
    inset.position.copy(end)
    inset.scale.set(r, r, 0.016)
    inset.quaternion.copy(hem.quaternion)
  }
}

export function hand(s: Shop, parent: T.Group, side: number) {
  const wrist = group(parent)
  const palm = group(wrist)
  palm.scale.x = side
  const { skin, oval } = s
  const contour = new T.CatmullRomCurve3(
    [
      [0.069, 0.282, 0.075],
      [0.152, 0.117, 0.136],
      [0.158, -0.089, 0.133],
      [0.198, -0.235, 0.133],
      [0.213, -0.384, 0.116],
      [0.177, -0.479, 0.081],
      [0.01, -0.513, 0.001],
    ].map((p) => new T.Vector3(...p)),
  )
  const { g, pos } = patch(24, 20)
  for (let row = 0; row <= 20; row++) {
    const v = contour.getPoint(row / 20)
    for (let col = 0; col <= 24; col++) {
      const angle = (col * tau) / 24
      pos.setXYZ(row * 25 + col, -v.x * Math.sin(angle), v.y, v.z * Math.cos(angle))
    }
  }
  g.computeVertexNormals()
  mesh(palm, g, skin)
  oval(palm, skin, -0.157, -0.267, -0.009, 0.103, 0.16, 0.088).rotation.z = -0.45
  oval(palm, skin, -0.247, -0.399, -0.02, 0.078, 0.133, 0.074).rotation.z = -0.58
  const fingers: { knuckle: T.Group; tip: T.Group }[] = []
  for (let i = 0; i < 4; i++) {
    const knuckle = group(palm, (i - 1.5) * 0.098, -0.408 + 0.019 * Math.abs(i - 1), 0)
    knuckle.rotation.z = (i - 1.5) * 0.048
    const length = [0.131, 0.147, 0.137, 0.114][i]
    oval(knuckle, skin, 0, -length * 0.69, 0, 0.065, length * 1.23, 0.068)
    const tip = group(knuckle, 0, -length * 1.36, 0)
    oval(tip, skin, 0, -length * 0.58, 0, 0.058, length * 1.16, 0.058)
    fingers.push({ knuckle, tip })
  }
  return {
    wrist,
    curl: (amount: number) => {
      for (const [i, { knuckle, tip }] of fingers.entries()) {
        knuckle.rotation.x = amount * (0.75 + i * 0.09)
        tip.rotation.x = amount * 1.13
      }
    },
  }
}

export function sneaker(s: Shop, parent: T.Group) {
  const ankle = group(parent),
    { paint, block, oval, ivory } = s
  oval(ankle, paint('#ecdccc'), 0, 0.083, -0.065, 0.2, 0.159, 0.209)
  const sole = paint('#e6cdb8')
  block(ankle, sole, 0, -0.361, 0.199, 0.71, 0.263, 1.31, 0.126)
  block(ankle, ivory, 0, -0.281, 0.199, 0.715, 0.18, 1.318, 0.086)
  block(ankle, paint('#f4e3d4'), 0, -0.171, 0.18, 0.68, 0.33, 1.241, 0.158)
  block(ankle, paint('#efdbc9'), 0, -0.021, -0.111, 0.635, 0.512, 0.704, 0.18)
  oval(ankle, ivory, 0, 0.052, 0.11, 0.227, 0.173, 0.352).rotation.x = 0.54
  for (const side of [-1, 1]) {
    const strip = block(ankle, paint('#ead3c1'), side * 0.218, 0.016, 0.214, 0.159, 0.135, 0.659, 0.067)
    strip.rotation.x = 0.54
    curve(ankle, sole, 0.009, [
      [side * 0.338, -0.14, -0.313],
      [side * 0.333, -0.112, 0.363],
      [side * 0.236, -0.039, 0.584],
      [0, -0.022, 0.63],
    ])
  }
  for (let j = 0; j < 5; j++) {
    const y = 0.204 - 0.064 * j,
      z = 0.071 + j * 0.096
    const k = j % 2 === 0 ? 1 : -1
    for (const side of [-1, 1])
      oval(ankle, paint('#ac8873'), side * 0.207, y - 0.017, z, 0.034, 0.031, 0.035)
    curve(ankle, ivory, 0.025, [
      [-0.208, y, z],
      [-0.121, y + 0.051, z + 0.019 * k],
      [0.112, y + 0.047, z - 0.025 * k],
      [0.208, y, z],
    ])
  }
  for (let i = -2; i <= 2; i++)
    oval(ankle, sole, i * 0.068, -0.008, 0.542 + 0.027 * Math.abs(i), 0.012, 0.013, 0.012)
  return ankle
}

export function props(s: Shop, root: T.Group) {
  const { paint, block, ivory } = s
  const keyboard = group(root, 0, -0.93, -0.036)
  const plastic = paint('#ff9018')
  const key = block(keyboard, plastic, 0, 0, 0, 3.86, 1.66, 2.93, 0.257)
  const attr = key.geometry.getAttribute('position')
  for (let i = 0; i < attr.count; i++) {
    const k = 1 - 0.14 * attr.getY(i)
    attr.setXYZ(i, attr.getX(i) * k, attr.getY(i), attr.getZ(i) * k)
  }
  key.geometry.computeVertexNormals()
  const sign = group(keyboard, 0.91, -0.035, 1.52)
  sign.rotation.x = 0.24
  for (const d of [-1, 1])
    curve(sign, ivory, 0.045, [
      [0.238 * d, 0.188, 0],
      [0.41 * d, 0, 0],
      [0.238 * d, -0.182, 0],
    ])
  curve(sign, ivory, 0.045, [
    [0.082, 0.258, 0],
    [-0.086, -0.258, 0],
  ])
  const laptop = group(root, -0.165, 0.506, 1.871)
  laptop.rotation.x = -0.095
  const metal = paint('#aaa0a1')
  block(laptop, metal, 0, 0.065, -0.49, 1.814, 0.084, 1.124, 0.041)
  const lid = group(laptop)
  lid.rotation.x = 0.22
  block(lid, paint('#d6cacc'), 0, 0.592, 0, 1.84, 1.176, 0.087, 0.043)
  bolt(lid, s, 0, 0.61, 0.044, 0.89)
  const book = group(root, 0, 1.165, 1.443)
  book.rotation.x = -0.2
  for (const d of [-1, 1]) {
    const page = group(book)
    page.rotation.y = d * 0.39
    block(page, paint('#e47626'), d * 0.519, -0.024, 0, 1.07, 1.283, 0.158, 0.071)
    block(page, ivory, d * 0.51, 0.073, -0.104, 1, 1.364, 0.136, 0.062)
    block(page, paint('#f8982e'), d * 0.505, 0.067, -0.186, 1.04, 1.339, 0.052, 0.024)
  }
  block(book, paint('#cf6120'), 0, 0, 0, 0.115, 1.265, 0.159, 0.054)
  bolt(book, s, 0.358, 0.151, -0.042, 0.72).rotation.y = 0.39
  const plane = group(root, 0, -0.452, 0.06)
  const fold = (vertices: P[], c: string) => {
    const g = new T.BufferGeometry().setFromPoints(vertices.map(V))
    g.computeVertexNormals()
    const m = s.paint(c)
    m.side = T.DoubleSide
    mesh(plane, g, m)
  }
  const nose: P = [-2.952, -0.23, 1.17]
  for (const side of [-1, 1]) {
    const crease: P = [2.295, 0.326, side * 0.184 - 0.5]
    fold([nose, crease, [2.853, 0.552, side * 2.33 - 0.5]], side > 0 ? '#6682fd' : '#a3b8ff')
    fold([nose, [1.745, -1.267, -0.408], crease], side > 0 ? '#405ad1' : '#223891')
  }
  plane.rotation.x = 0.25
  return { keyboard, laptop, book, plane }
}
