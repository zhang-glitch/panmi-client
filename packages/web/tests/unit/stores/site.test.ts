// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { useSiteStore } from '@/stores/site'
import { useThemeStore } from '@/stores/theme'
import { read, write } from '@/utils/storage'
import { setupWeb } from '../../setup'
import { mockHttp } from '../../mocks/http'
import { config } from '../../fixtures/portal'

setupWeb()
test('配置失败可重试，只展示启用网盘并保留未知代码', async () => {
  const { reply } = mockHttp()
  const site = useSiteStore()
  reply({}, 503)
  await site.load()
  expect(site.failed).toBe(true)
  expect(site.drives).toEqual([])
  reply(config)
  await site.load()
  expect(site.failed).toBe(false)
  expect(site.drives).toEqual([config.panTypes[0]])
  expect(site.driveLabel('a')).toBe('甲盘')
  expect(site.driveLabel('b')).toBe('b')
  expect(window.setTheme).toHaveBeenCalledWith('light')
  expect(read('panmi-default')).toBe('light')
})

test('手动选择优先于站点默认值', () => {
  const theme = useThemeStore()
  theme.select('dark')
  theme.applyDefault('light')
  expect(theme.mode).toBe('dark')
  expect(read('panmi-theme')).toBe('dark')
  expect(window.setTheme).toHaveBeenCalledExactlyOnceWith('dark')
})
test('浏览器禁止存储时，主题在当前页面仍可使用', () => {
  vi.stubGlobal('localStorage', undefined)
  expect(read('theme')).toBeNull()
  expect(() => write('theme', 'dark')).not.toThrow()
  useThemeStore().select('dark')
  expect(window.setTheme).toHaveBeenCalledWith('dark')
  vi.unstubAllGlobals()
})

test('邮箱转换为邮件链接，非 HTTPS 链接隐藏', () => {
  const site = useSiteStore()
  for (const [value, expected] of [
    ['test@example.test', 'mailto:test@example.test'],
    ['http://example.test', ''],
    ['https://', ''],
    ['https://demo@example.test', ''],
    ['https://u:p@example.test', ''],
    ['javascript:alert(1)', ''],
    ['', ''],
  ]) {
    site.config = { ...config, site: { ...config.site, feedbackTarget: value } }
    expect(site.feedback).toBe(expected)
  }
})
