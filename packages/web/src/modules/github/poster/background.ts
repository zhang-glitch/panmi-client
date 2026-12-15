import type { Geometry } from './geometry'
import type { Scene } from './templates'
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
  paper: HTMLImageElement,
  { id, height: h }: Geometry,
) {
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
