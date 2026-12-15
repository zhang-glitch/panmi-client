import type { Sheet } from './geometry'
import { templates } from '../ranking'
export async function download(data: Sheet, canvas: HTMLCanvasElement) {
  const png = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('PNG'))), 'image/png'),
  )
  const a = document.createElement('a')
  a.download = ['盘觅', data.name, data.period, templates[data.template]].join('-') + '.png'
  a.href = URL.createObjectURL(png)
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
