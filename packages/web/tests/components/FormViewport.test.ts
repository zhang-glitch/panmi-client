// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { openEditor, useFormViewport } from '@/components/formViewport'
import { mountLogic, setupWeb, stubDialogs } from '../setup'
setupWeb()

test('桌面编辑器优先定位可输入字段，键盘缩小视口后保持输入可见', () => {
  stubDialogs()
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const viewport = Object.assign(new EventTarget(), { height: innerHeight, offsetTop: 0 })
  vi.stubGlobal('visualViewport', viewport)
  const { unmount } = mountLogic(useFormViewport)
  const dialog = document.createElement('dialog')
  dialog.innerHTML = '<button>关闭</button><input readonly><input type="file"><textarea></textarea>'
  document.body.append(dialog)
  const field = dialog.querySelector('textarea')!
  field.scrollIntoView = vi.fn()
  openEditor(dialog)
  expect(document.activeElement).toBe(field)
  viewport.height = 300
  viewport.offsetTop = 5
  viewport.dispatchEvent(new Event('resize'))
  const style = document.documentElement.style
  expect(style.getPropertyValue('--form-top')).toBe('5px')
  expect(style.getPropertyValue('--form-height')).toBe('300px')
  expect(style.getPropertyValue('--form-bottom')).toBe(innerHeight - 305 + 'px')
  expect(field.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' })
  dialog.replaceChildren()
  openEditor(dialog)
  dialog.remove()
  unmount()
  viewport.dispatchEvent(new Event('scroll'))
  expect(style.getPropertyValue('--form-top')).toBe('')
  expect(style.getPropertyValue('--form-height')).toBe('')
})
