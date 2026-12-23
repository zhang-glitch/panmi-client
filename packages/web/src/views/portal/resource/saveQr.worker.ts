import { encode } from 'uqr'

// 只传递原始码点，避免主线程解析长链接生成的大段 SVG。每格一个像素，缩放由浏览器完成。
self.onmessage = ({ data }: MessageEvent<Uint8Array>) => {
  const qr = encode(Array.from(data), { ecc: 'M', border: 4 })
  const image = new ImageData(qr.size, qr.size)
  const pixels = image.data
  pixels.fill(255)
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (qr.data[y][x]) {
        const start = (y * qr.size + x) * 4
        pixels.fill(0, start, start + 3)
      }
    }
  }
  self.postMessage(image, { transfer: [image.data.buffer] })
}
