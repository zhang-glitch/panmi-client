import { config } from '../api'
import { copyFeedback, message } from '../state'
export const initial = { name: '', disclaimer: '', target: '', error: '', copyStatus: '' }
export function aboutModel(render: (value: Partial<typeof initial>) => void) {
  let serial = 0
  const clipboard = copyFeedback((copyStatus) => render({ copyStatus }))
  return {
    copy: clipboard.copy,
    async read() {
      clipboard.reset()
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
            copyStatus: '',
          })
      } catch (e) {
        if (id === serial) render({ ...initial, error: message(e) })
      }
    },
    hide() {
      clipboard.reset()
      ++serial
    },
  }
}
