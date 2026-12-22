type Context = CanvasRenderingContext2D
function makeBrush(ctx: Context, sheet: HTMLImageElement | null) {
  // 四种真实笔触。保留透明纤维，将墨色和透明度分别交给各主题控制。
  const cuts = [
    [112, 321],
    [355, 672],
    [696, 983],
    [1004, 1216],
  ]
  const stamp = document.createElement('canvas')
  const paint = stamp.getContext('2d')!
  return (
    kind: number,
    color: string,
    x: number,
    y: number,
    w: number,
    h: number,
    opacity = 1,
    rotate = 0,
  ) => {
    if (!sheet) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rotate)
      ctx.globalAlpha = opacity
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(18, h / 3))
      ctx.fill()
      ctx.restore()
      return
    }
    const [a, b] = cuts[kind],
      scale = sheet.naturalWidth / 1280
    stamp.width = Math.ceil(w * 1.5)
    stamp.height = Math.ceil(h * 1.5)
    paint.drawImage(
      sheet,
      38 * scale,
      a * scale,
      1190 * scale,
      (b - a) * scale,
      0,
      0,
      stamp.width,
      stamp.height,
    )
    paint.globalCompositeOperation = 'source-in'
    paint.fillStyle = color
    paint.fillRect(0, 0, stamp.width, stamp.height)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rotate)
    ctx.globalAlpha = opacity
    ctx.drawImage(stamp, -w / 2, -h / 2, w, h)
    ctx.restore()
  }
}

// 每张画布独享笔触缓存与调色，避免下载和预览互相覆盖。
export function createDrawing(ctx: Context, sheet: HTMLImageElement | null, ink: string, sage: string) {
  const brush = makeBrush(ctx, sheet)
  const sans = 'Arial,"Microsoft YaHei",sans-serif'
  function label(
    s: string,
    x: number,
    y: number,
    font: string,
    maxWidth: number,
    color = ink,
    align: CanvasTextAlign = 'center',
    stroke = 0,
    angle = 0,
  ) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.font = font
    ctx.textAlign = align
    const box = ctx.measureText(s),
      baseline = (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2
    ctx.fillStyle = ctx.strokeStyle = color
    ctx.lineJoin = 'round'
    if (stroke) {
      ctx.lineWidth = stroke
      ctx.strokeText(s, 0, baseline, maxWidth)
    }
    ctx.fillText(s, 0, baseline, maxWidth)
    ctx.restore()
    return Math.min(box.width, maxWidth)
  }

  function sparkle(x: number, y: number, r: number, color: string) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(r, r)
    ctx.fillStyle = color
    ctx.fill(new Path2D('M0 -1Q.1 -.12 .75 0Q.1 .12 0 1Q-.1 .12 -.75 0Q-.1 -.12 0 -1'))
    ctx.restore()
  }

  function line(x: number, y: number, end: number, color: string | CanvasGradient, weight = 1) {
    ctx.beginPath()
    ctx.strokeStyle = color
    ctx.lineWidth = weight
    ctx.moveTo(x, y)
    ctx.lineTo(end, y)
    ctx.stroke()
  }

  function shape(path: string, fill: string) {
    const p = new Path2D(path)
    ctx.fillStyle = fill
    ctx.fill(p)
  }
  function rect(x: number, y: number, w: number, b: number, r: number, fill: string, border?: string) {
    ctx.beginPath()
    ctx.roundRect(x, y, w, b, r)
    ctx.fillStyle = fill
    ctx.fill()
    if (border) {
      ctx.strokeStyle = border
      ctx.lineWidth = 2
      ctx.stroke()
    }
  }
  function stamp(x: number, y: number, r: number, n: number, fill: string) {
    ctx.beginPath()
    for (let k = 0; k < 2 * n; k++) {
      const a = (k * Math.PI) / n,
        rad = r * (k % 2 ? 0.91 : 1)
      ctx.lineTo(x + rad * Math.cos(a), y + rad * Math.sin(a))
    }
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
  }
  function petal(x: number, y: number, r: number, c: string) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(r / 46, r / 46)
    ctx.fillStyle = c
    for (let j = 0; j < 5; j++) {
      shape('M0 0 C-33 -9 -26 -47 -6 -46 L0 -39 L6 -46 C26 -47 33 -9 0 0Z', c)
      ctx.rotate((Math.PI * 2) / 5)
    }
    ctx.restore()
  }
  const kai = 'KaiTi,"Microsoft YaHei",sans-serif',
    mono = 'Consolas,monospace',
    treb = '"Trebuchet MS",Arial'
  function badge(n: number, x: number, y: number) {
    const [light, dark] = [
      ['#ffce62', '#d98211'],
      ['#bec9dc', '#6178a2'],
      ['#ffb989', '#b66039'],
    ][n]
    ctx.save()
    ctx.translate(x, y)
    const gradient = ctx.createLinearGradient(0, -47, 7, 40)
    gradient.addColorStop(0, light)
    gradient.addColorStop(1, dark)
    ctx.beginPath()
    for (let k = 0; k < 16; k++) {
      const r = k % 2 ? 33 : k % 4 ? 42 : 49,
        a = (k * Math.PI) / 8
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    ctx.closePath()
    ctx.lineJoin = 'round'
    ctx.lineWidth = 3
    ctx.strokeStyle = dark
    ctx.fillStyle = gradient
    ctx.stroke()
    ctx.fill()
    ctx.beginPath()
    ctx.arc(0, 0, 29, 0, Math.PI * 2)
    ctx.fillStyle = '#fff8eb'
    ctx.fill()
    ctx.lineWidth = 1.7
    ctx.strokeStyle = dark
    ctx.stroke()
    label(
      String(n + 1),
      0,
      0,
      'bold 40px Georgia',
      42,
      ['#a05900', '#455982', '#984327'][n],
      'center',
      1,
    )
    ctx.restore()
  }
  function twig(x: number, y: number, dir: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(dir, 1)
    ctx.strokeStyle = sage
    ctx.lineWidth = 1.7
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(45, 6, 94, -6)
    ctx.stroke()
    for (let j = 0; j < 7; j++) {
      ctx.save()
      ctx.translate(j * 10 + 14, j < 4 ? 1 : 0)
      ctx.rotate(j % 2 ? 0.55 : -0.75)
      ctx.fillStyle = ['#62864c', '#879342', '#455e37'][j % 3]
      ctx.fill(new Path2D('M0 0Q10 -10 22 0Q10 8 0 0Z'))
      ctx.restore()
    }
    ctx.restore()
  }
  function bookmark(i: number, x: number, y: number) {
    ctx.save()
    ctx.translate(x, y)
    const [top, bottom] = [
      ['#39764d', '#154232'],
      ['#d69a34', '#995615'],
      ['#b76943', '#873c21'],
    ][i]
    const g = ctx.createLinearGradient(0, -43, 20, 43)
    g.addColorStop(0, top)
    g.addColorStop(1, bottom)
    ctx.fillStyle = g
    ctx.fill(new Path2D('M-32 -44 H32 V47 L0 31 L-32 47Z'))
    ctx.lineWidth = 1.1
    ctx.strokeStyle = '#ffdf92'
    ctx.setLineDash([3, 3])
    ctx.stroke(new Path2D('M-26 -43 V37 L0 24 L26 37 V-43'))
    ctx.setLineDash([])
    line(-35, -44, 35, '#744d29', 3)
    label(String(i + 1), 0, -8, 'bold 42px Georgia', 40, '#fff8d6', 'center', 1)
    ctx.restore()
  }

  // 让表头分隔线在两端淡出，画面边缘留给原画。
  function rule(y: number, color: string) {
    const fade = ctx.createLinearGradient(45, 0, 1035, 0)
    fade.addColorStop(0, color + '00')
    fade.addColorStop(0.15, color + '99')
    fade.addColorStop(0.85, color + '99')
    fade.addColorStop(1, color + '00')
    line(45, y, 1035, fade, 2)
  }

  function fit(value: string, font: string, width: number) {
    ctx.font = font
    if (ctx.measureText(value).width <= width) return value
    const chars = Array.from(value)
    while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop()
    return chars.join('') + '…'
  }

  return {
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
  }
}
