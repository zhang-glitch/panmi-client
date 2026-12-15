import { drawArtwork } from './artwork'
import { posterGeometry, type Sheet } from './geometry'

// 所有外部头像在设置 src 前启用匿名跨域。超时或不可读时只画首字母，保证画布可导出。
async function image(src?: string | null) {
  if (!src) return null
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = src
  let timer: number
  try {
    return await Promise.race([
      img.decode().then(() => img),
      new Promise<null>((resolve) => {
        timer = window.setTimeout(() => resolve(null), 6000)
      }),
    ])
  } catch {
    return null
  } finally {
    window.clearTimeout(timer!)
  }
}
function art(name: string) {
  return image('/ranking-art/github-' + name + '.png?v=20261215')
}

// 调用者负责传入已选模板，管理预览与下载无需访问个人偏好。
export async function renderPoster(data: Sheet) {
  const geo = posterGeometry(data)
  const { id, start, step, size, center, height } = geo
  const file = ['grove', 'pier', 'observatory'].includes(id) ? id : 'scene-' + id
  const [paper, sheet, avatars] = await Promise.all([
    art(file),
    art('ink'),
    Promise.all(data.items.map((item) => image(item.avatarUrl))),
    document.fonts.ready,
  ])
  if (!paper || !sheet) throw Error('海报素材加载失败')
  const canvas = document.createElement('canvas')
  canvas.width = 1620
  canvas.height = height * 1.5
  const ctx = canvas.getContext('2d')!
  ctx.scale(1.5, 1.5)
  drawArtwork(ctx, data, geo, paper, sheet)
  avatars.forEach((avatar, i) => {
    const x = center - size / 2,
      y = start + step * (i + 0.5) - size / 2
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, size, size, (size * geo.radius) / 100)
    ctx.lineWidth = 4.8
    ctx.strokeStyle = '#fffefa'
    ctx.stroke()
    ctx.clip()
    if (avatar) ctx.drawImage(avatar, x, y, size, size)
    else {
      ctx.fillStyle = geo.avatarInk
      ctx.fillRect(x, y, size, size)
      ctx.font = 'bold 30px Arial'
      ctx.textAlign = 'center'
      ctx.fillStyle = 'white'
      ctx.fillText(data.items[i].owner[0].toUpperCase(), center, y + size / 2 + 10)
    }
    ctx.restore()
  })
  return canvas
}
