import type { Geometry } from './geometry'
import { specs, type Scene } from './templates'

// 原画由部署环境提供。无法解码时使用模板配色直接绘制，不依赖额外图片或外部字体。
function drawLandscape(ctx: CanvasRenderingContext2D, id: Scene, height: number) {
  const [ink, accent, dim, , , tones] = specs[id]
  const night = id === 'observatory'
  const paper = night ? '#20244c' : '#fffdf8'
  ctx.save()
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, 1080, height)
  const wash = ctx.createLinearGradient(0, 0, 0, height)
  wash.addColorStop(0, accent + '33')
  wash.addColorStop(0.35, accent + '04')
  wash.addColorStop(0.75, accent + '08')
  wash.addColorStop(1, dim + '55')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, 1080, height)
  if (id === 'trending') {
    ctx.fillStyle = accent
    ctx.fill(new Path2D('M0 0H1080V175Q540 226 0 175Z'))
  }
  ctx.translate(0, height)
  ctx.fillStyle = night ? accent : '#ffbf5b'
  ctx.beginPath()
  ctx.arc(745, -223, 88, 0, Math.PI * 2)
  ctx.fill()
  const hills = [
    'M0 -218 Q160 -322 410 -182 T880 -212 L1080 -286 V0H0Z',
    'M0 -108 Q235 -252 504 -141 T1080 -190 V0H0Z',
    'M0 -130 Q320 -29 575 -105 T1080 -56 V0H0Z',
  ]
  const colors = [dim + '59', accent + '99', night ? '#121631' : ink]
  hills.forEach((path, i) => {
    ctx.fillStyle = colors[i]
    ctx.fill(new Path2D(path))
  })
  for (const [i, x] of [94, 280, 468, 936].entries()) {
    ctx.fillStyle = night ? ink : tones[i % 3]
    ctx.save()
    ctx.translate(x, -325 + (i % 3) * 46)
    ctx.fill(new Path2D('M0 -14 Q1 0 12 0 Q1 1 0 14 Q-1 1 -12 0 Q-1 -1 0 -14Z'))
    ctx.restore()
  }
  ctx.restore()
}
// 按 1080 宽标出原画中不含花瓣、树叶和人物的区间。
const skyBands: Record<Scene, number[]> = {
  code: [570, 780],
  office: [448, 542],
  host: [490, 640],
  grove: [300, 700],
  trending: [510, 628],
  stars: [410, 630],
  observatory: [444, 764],
  dev: [340, 816],
  pier: [480, 770],
  cloud: [452, 680],
}
export function drawScene(
  ctx: CanvasRenderingContext2D,
  paper: HTMLImageElement | null,
  { id, height: h }: Geometry,
) {
  if (!paper) return drawLandscape(ctx, id, h)
  const u = paper.width / 1080,
    base = paper.height / u
  const [from, to] = skyBands[id]
  // 极短榜向两端借一点渐变区，给中间保留过渡，避免上下两幅画直接碰在一起。
  const inset = Math.max(0, Math.ceil((base - h - (to - from) + 64) / 4) * 2)
  const top = from - inset,
    foot = base - to - inset,
    span = h - top - foot,
    band = base - top - foot
  ctx.drawImage(paper, 0, 0, paper.width, top * u, 0, 0, 1080, top)
  // 奇数段交替翻转，首尾与原图连续。分界取偶数，避免 1.5 倍导出出现半像素接缝。
  const parts = 2 * Math.floor(span / (2 * band)) + 1
  for (let i = 0; i < parts; i++) {
    const y = top + 2 * Math.round((i * span) / parts / 2)
    const end = top + 2 * Math.round(((i + 1) * span) / parts / 2)
    ctx.save()
    ctx.translate(0, i % 2 ? end : y)
    if (i % 2) ctx.scale(1, -1)
    ctx.drawImage(paper, 0, top * u, paper.width, band * u, 0, 0, 1080, end - y)
    ctx.restore()
  }
  ctx.drawImage(paper, 0, (base - foot) * u, paper.width, foot * u, 0, h - foot, 1080, foot)
}
