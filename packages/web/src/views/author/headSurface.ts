import * as T from 'three'

// Model coordinates are pixels in one square of the two-expression texture.
// Round the crown and jaw separately. A shallow, nearly planar band at each
// lens keeps the eyelids tangent to the glasses as the head turns.
const size = 887
const pivotY = 589
function point(u: number, v: number) {
  const x = u - 488
  const cheek = Math.exp(-(((v - 640) / 205) ** 2))
  const skull = 255 - 0.00122 * x * x - 0.00131 * (v - 504) ** 2
  const hair = 297 - 0.00125 * (u - 455) ** 2 - 0.00165 * (v - 365) ** 2
  const fringe = 1 / (1 + Math.exp((v - 461) / 21))
  const nose = 44 * Math.exp(-(((u - 500) / 36) ** 2 + ((v - 636) / 53) ** 2))
  const jaw = 95 * Math.exp(-(((v - 865) / 76) ** 2))
  const z = T.MathUtils.lerp(skull - jaw + nose + 12 * cheek, hair, fringe)
  return new T.Vector3(x, pivotY - v, Math.max(-40, z))
}
export function createSurface(image: HTMLImageElement, lost: () => void) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  if (!context) return
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true })
  renderer.setSize(800, 800, false)
  const atlas = new T.Texture(image)
  atlas.colorSpace = T.SRGBColorSpace
  atlas.needsUpdate = true
  atlas.repeat.x = 0.5
  const surface = new T.PlaneGeometry(size, size, 96, 96)
  const { position, uv } = surface.attributes
  for (let i = 0; i < position.count; i++) {
    const p = point(uv.getX(i) * size, (1 - uv.getY(i)) * size)
    position.setXYZ(i, p.x, p.y, p.z)
  }
  const material = new T.MeshBasicMaterial({ map: atlas, transparent: true, side: T.DoubleSide })
  const head = new T.Mesh(surface, material)
  const scene = new T.Scene()
  scene.add(head)
  const camera = new T.OrthographicCamera(-488, size - 488, pivotY, pivotY - size, 1, 1700)
  camera.position.z = 900
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  canvas.addEventListener('webglcontextlost', lost, { once: true })
  // Project an eye's centre and both tangent vectors through the same matrix.
  function eye(side: number) {
    const x = 500 + side * 120
    const project = (u: number, v: number) => point(u, v).applyMatrix4(head.matrix)
    const c = project(x, 571)
    const dx = project(x - 60 * side, 571)
      .sub(project(x + 60 * side, 571))
      .divideScalar(120)
    const dy = project(x, 601).sub(project(x, 541)).divideScalar(60)
    return `matrix(${dx.x} ${-dx.y} ${dy.x} ${-dy.y} ${c.x + 488} ${pivotY - c.y})`
  }
  return {
    canvas,
    turn(yaw: number, pitch: number, laughing: boolean) {
      atlas.offset.x = laughing ? 0 : 0.5
      head.rotation.set(pitch, yaw, 0, 'YXZ')
      renderer.render(scene, camera)
      return [eye(-1), eye(1)]
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.remove()
      atlas.dispose()
      surface.dispose()
      material.dispose()
      renderer.dispose()
      if (!context.isContextLost()) renderer.forceContextLoss()
    },
  }
}
export type HeadSurface = ReturnType<typeof createSurface>
