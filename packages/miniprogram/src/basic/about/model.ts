import { config } from '../api'
import { message } from '../state'
export const initial = { name: '', disclaimer: '', target: '', error: '' }
export function aboutModel(render: (value: typeof initial) => void) {
  let serial = 0
  return {
    async read() {
      const id = ++serial
      try {
        const { site } = await config()
        const target = site.feedbackTarget.trim()
        if (id === serial)
          render({
            name: site.siteName || '盘觅',
            disclaimer: site.disclaimer,
            target: /^(https:\/\/[^\s/@]+(?:\/\S*)?|(?:mailto:)?[^\s@]+@[^\s@]+\.[^\s@]+)$/i.test(target)
              ? target.replace(/^mailto:/i, '')
              : '',
            error: '',
          })
      } catch (e) {
        if (id === serial) render({ ...initial, error: message(e) })
      }
    },
    hide() {
      ++serial
    },
  }
}
