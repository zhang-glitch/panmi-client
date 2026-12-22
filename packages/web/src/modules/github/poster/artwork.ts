import { posterLabels, count, detail } from '../ranking'
import type { Sheet, Geometry } from './geometry'
import { specs } from './templates'
import { drawScene } from './background'
import { createDrawing } from './drawing'

// 背景、模板标题、名次与仓库行共用一套几何坐标，头像由渲染入口按同一坐标叠加。
export function drawArtwork(
  ctx: CanvasRenderingContext2D,
  data: Sheet,
  geo: Geometry,
  paper: HTMLImageElement | null,
  sheet: HTMLImageElement | null,
) {
  const { id, head, start, step } = geo
  const [ink, accent, dim, , , tones] = specs[id],
    info = posterLabels(data)
  const mode = data.mode
  const date = data.start ? info.date : '截至 ' + info.date
  const subtitle = info.subtitle.replace('新秀', '新建')
  ctx.imageSmoothingQuality = 'high'
  drawScene(ctx, paper, geo)

  const {
    brush,
    sans,
    label,
    sparkle,
    line,
    shape,
    rect,
    stamp,
    petal,
    kai,
    mono,
    treb,
    badge,
    twig,
    bookmark,
    rule,
    fit,
  } = createDrawing(ctx, sheet, ink, dim)
  const meta = 'bold 35px ' + sans,
    cream = '#fff5d6',
    sage = dim,
    gold = '#b87c27'
  let rowColor: string = ink
  switch (id) {
    case 'pier':
      brush(1, '#ffd149', 697, 174, 407, 48, 0.63, -0.035)
      label('GitHub', 357, 136, 'italic 900 97px ' + treb, 317, ink, 'center', 2, -0.04)
      label(data.name, 728, 136, 'bold 98px ' + kai, 375, ink, 'center', 2, -0.04)
      label(subtitle, 311, 267, meta, 415, accent)
      sparkle(540, 267, 14, gold)
      label(date, 764, 267, meta, 386, ink)
      brush(0, '#80d6d3', 540, head, 985, 75, 0.54, -0.004)
      break
    case 'observatory':
      label('GitHub', 540, 66, 'bold 47px Georgia', 197, cream)
      for (const x of [411, 669]) sparkle(x, 66, 10, accent)
      label(data.name, 540, 161, 'bold 96px ' + kai, 725, accent, 'center', 2)
      label(subtitle, 313, 255, meta, 406, ink)
      sparkle(540, 255, 12, accent)
      label(date, 760, 255, 'bold 34px ' + treb, 380, ink)
      rule(head - 38, accent)
      rule(head + 38, accent)
      rowColor = accent
      break
    case 'grove':
      twig(436, 101, -1)
      twig(644, 101, 1)
      label('GitHub', 540, 100, 'bold 47px Georgia', 185, ink)
      label(data.name, 540, 211, 'italic bold 110px Georgia,' + kai, 754, ink, 'center', 1.4)
      label(subtitle, 312, 315, meta, 411, accent)
      sparkle(540, 315, 12, gold)
      label(date, 760, 315, 'bold 34px ' + treb, 383, sage)
      shape('M53 367 H1027 L1008 398 L1027 429 H53 L72 398Z', '#1c5038')
      line(69, 373, 1011, '#d5b96a')
      line(69, 423, 1011, '#d5b96a')
      rowColor = cream
      break
    case 'trending':
      ctx.save()
      ctx.shadowColor = '#8b240d'
      ctx.shadowOffsetY = 6
      label('GitHub', 367, 91, 'italic 900 104px "Arial Black",Arial', 368, cream, 'center', 3, -0.045)
      label(data.name, 731, 89, 'bold 102px ' + kai, 302, cream, 'center', 4, -0.05)
      ctx.restore()
      label(subtitle, 330, 260, 'italic bold 35px ' + sans, 450, accent, 'center', 0.45)
      label(date, 790, 260, meta, 370, ink)
      brush(0, '#d36929', 540, head, 989, 74, 0.22, -0.003)
      break
    case 'stars':
      label('GitHub', 378, 133, 'bold 90px Georgia', 302, ink, 'center', 1)
      label(data.name, 714, 133, 'bold 91px ' + kai, 328, ink, 'center', 2)
      label(subtitle, 323, 253, meta, 389, ink)
      sparkle(540, 253, 17, gold)
      label(date, 751, 253, meta, 367, ink)
      rule(head - 39, accent)
      rule(head + 39, accent)
      break
    case 'dev':
      label('GitHub', 561, 82, 'italic bold 57px Georgia', 232, accent, 'center', 0.6, -0.03)
      brush(1, '#e9a147', 540, 220, 549, 47, 0.48, -0.024)
      label(data.name, 540, 193, 'bold 101px ' + kai, 674, ink, 'center', 3, -0.035)
      label(subtitle, 313, 316, meta, 432, accent)
      label(date, 777, 316, 'bold 36px ' + treb, 408, ink)
      brush(0, '#da8d39', 540, head, 1020, 84, 0.31, 0.001)
      break
    case 'cloud':
      label('GitHub', 361, 104, 'italic bold 85px ' + treb, 289, ink, 'center', 2.4, -0.025)
      label(data.name, 714, 104, 'bold 79px ' + kai, 382, ink, 'center', 2.7, -0.03)
      label(subtitle, 540, 207, 'bold 38px ' + sans, 624, ink)
      label(date, 540, 302, 'bold 36px ' + treb, 447, accent)
      for (let x of [181, 779])
        for (let j = 0; j < 6; j++)
          line(x + j * 21, 302, x + j * 21 + 13, j % 2 ? '#e87366' : '#459ccd', 4)
      brush(0, '#72c4ef', 540, head, 994, 79, 0.26)
      break
    case 'host':
      label('GitHub', 540, 80, 'bold 48px ' + treb, 209, accent)
      label(data.name, 540, 180, 'bold 88px ' + sans, 537, ink, 'center', 1.2)
      label(subtitle, 316, 289, meta, 397, accent)
      label(date, 757, 289, meta, 379, ink)
      rule(head - 40, accent)
      rule(head + 40, accent)
      break
    case 'code':
      label('< GitHub />', 588, 107, 'bold 44px ' + mono, 286, accent)
      label(data.name, 552, 205, 'bold 97px ' + sans, 626, ink, 'center', 1.5)
      label(subtitle, 330, 318, meta, 405, ink)
      label('/', 550, 318, 'italic 40px Georgia', 28, accent)
      label(date, 766, 318, 'bold 35px ' + mono, 381, ink)
      brush(0, '#8c68cc', 540, head, 990, 79, 0.22, -0.004)
      break
    case 'office':
      label('GitHub', 540, 74, 'italic bold 52px Georgia', 220, accent, 'center', 0.7)
      label(data.name, 540, 170, 'bold 97px ' + kai, 546, ink, 'center', 3, -0.026)
      label(subtitle, 321, 291, meta, 389, accent)
      petal(541, 291, 15, '#d78293')
      label(date, 776, 291, 'bold 34px ' + treb, 386, ink)
      brush(0, '#e9849b', 540, head, 1016, 85, 0.33, 0.002)
      break
  }
  const heading = 'bold 31px ' + sans
  label('排名', id === 'code' ? 130 : 115, head, heading, 99, rowColor)
  label('项目 / 用途', 470, head, heading, 373, rowColor)
  label(info.column, 894, head, heading, 219, rowColor)
  function marker(i: number, y: number) {
    const color = tones[i] || dim,
      s = String(i + 1).padStart(2, '0')
    ctx.save()
    ctx.translate(115, y)
    switch (id) {
      case 'grove':
        if (i < 3) bookmark(i, 0, 0)
        else label(s, 0, 0, 'bold 40px ' + treb, 65, dim)
        break
      case 'observatory':
        if (i < 3) badge(i, 0, 0)
        else label(s, 0, 0, 'italic bold 40px Georgia', 66, dim)
        break
      case 'pier':
        brush(2, i < 3 ? color : '#007a8e', 0, 0, 100, 72, 1, -0.085)
        if (!i) {
          ctx.save()
          ctx.translate(-35, -29)
          ctx.rotate(-0.51)
          shape('M-13 3 L-16 -11 L-6 -4 L0 -15 L7 -4 L16 -11 L13 3 Z M-12 5 H12 V9 H-12 Z', '#ec9203')
          ctx.restore()
        }
        label(s, 0, 0, 'italic bold 41px ' + treb, 61, 'white', 'center', 1.5, -0.065)
        break
      case 'trending':
        if (i < 3) shape('M-38 -31 H47 L35 31 H-50Z', color)
        label(s, 0, 0, 'italic 900 37px "Arial Black",Arial', 62, i < 3 ? cream : ink)
        break
      case 'stars':
        if (i < 3) {
          ctx.save()
          ctx.rotate(-0.35)
          ctx.beginPath()
          ctx.ellipse(0, 0, 54, 18, 0, 0, Math.PI * 2)
          ctx.strokeStyle = color
          ctx.lineWidth = 3
          ctx.stroke()
          ctx.restore()
          rect(-36, -36, 72, 72, 36, color)
          sparkle(32, -29, 15, '#ecad33')
        }
        label(s, 0, 0, 'bold 36px Georgia', 54, i < 3 ? 'white' : dim)
        break
      case 'dev':
        if (i < 3) brush(2, color, 0, 0, 115, 74, 0.97, -0.06)
        label(s, 0, 0, 'italic bold 40px Georgia', 65, i < 3 ? cream : accent, 'center', 0.8, -0.045)
        break
      case 'cloud':
        stamp(0, 0, 44, 24, i < 3 ? color : '#dbebf4')
        rect(-36, -36, 72, 72, 36, 'transparent', i < 3 ? '#ffffffac' : '#86b8cb')
        label(s, 0, 0, 'bold 36px ' + treb, 52, i < 3 ? 'white' : ink)
        break
      case 'host':
        if (i < 3) shape('M-36 -10 L0 -40 L36 -10 V32 H-36Z', color)
        label(s, 0, i < 3 ? 6 : 0, 'bold 38px ' + treb, 53, i < 3 ? 'white' : dim)
        break
      case 'code':
        if (i < 3) brush(2, color, 0, 0, 110, 76, 0.93, -0.05)
        label(s, 0, 0, 'bold 40px ' + mono, 68, i < 3 ? 'white' : accent)
        break
      case 'office':
        if (i < 3) petal(0, 0, 47, color)
        label(s, 0, 0, 'bold 35px ' + treb, 54, i < 3 ? 'white' : dim, 'center', 0.6)
        break
    }
    ctx.restore()
  }

  data.items.forEach((item, i) => {
    const y = start + (i + 0.5) * step
    if (i) {
      ctx.save()
      if (['cloud', 'office', 'dev', 'grove', 'pier'].includes(id)) ctx.setLineDash([5, 6])
      line(67, y - 70, 1013, dim + '39', 1.5)
      if (['stars', 'observatory'].includes(id)) sparkle(115, y - 70, 6, '#b99359')
      ctx.restore()
    }
    marker(i, y)
    const ownerFont = '24px ' + sans,
      nameFont = 'bold 38px ' + sans
    const owner = fit('/ ' + item.owner, ownerFont, 210)
    const room = 494 - ctx.measureText(owner).width
    const name = fit(item.name, nameFont, room * 1.18)
    const w = label(name, 281, y - 23, nameFont, room, ink, 'left', 0.5)
    label(owner, 294 + w, y - 20, ownerFont, 211, dim, 'left')
    const font = '29px ' + sans,
      description = detail(item)
    label(fit(description, font, 510), 281, y + 24, font, 510, ink + 'eb', 'left')
    const value = count(item, mode),
      trend = mode === 'trend',
      cy = y - (trend ? 15 : 0)
    if (i < 3 && ['dev', 'pier'].includes(id))
      brush(1, ['#ffcb4b', '#b3c3d8', '#ec9664'][i], 913, cy + 4, 180, 64, 0.52, -0.03)
    label(
      value,
      991,
      cy,
      'bold 46px ' + (id === 'code' ? mono : treb),
      179,
      i < 3 ? accent : ink,
      'right',
      0.8,
    )
    if (trend)
      label('总 ' + item.stars.toLocaleString('en-US'), 991, y + 27, '24px ' + sans, 177, dim, 'right')
  })
  const bottom = start + data.items.length * step
  if (id === 'grove') rule(bottom, dim)
}
