// 只排除近乎纯色或严重模糊的占位图。保留有清晰纹理的普通二维码及小程序码。
export function hasImageDetail(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  const size = 100
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return true
  try {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, size, size)
    ctx.drawImage(image, 0, 0, size, size)
    const { data } = ctx.getImageData(0, 0, size, size)
    // 在接近侧栏显示尺寸的缩略图上，至少 1% 的相邻像素有明显反差。
    let edges = 0
    for (let i = 4; i < data.length; i += 4) {
      if (i % (size * 4) === 0) continue
      const contrast = Math.max(
        Math.abs(data[i] - data[i - 4]),
        Math.abs(data[i + 1] - data[i - 3]),
        Math.abs(data[i + 2] - data[i - 2]),
      )
      if (contrast >= 32 && ++edges >= size * size * 0.01) return true
    }
    return false
  } catch {
    // 跨域图片或浏览器限制画布读取时，仍按站点配置展示。
    return true
  }
}
