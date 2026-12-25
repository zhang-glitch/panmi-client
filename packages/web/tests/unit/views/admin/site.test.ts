import { test, expect } from 'vitest'
import { siteProblem } from '@/views/admin/site/validation'
import { feedbackHref } from '@/modules/site/feedback'
import { pick, payload } from '@/modules/admin/config/fields'
import { siteConfig } from '../../../fixtures/site'
test('只编辑公开字段，二维码先按顺序显示，冲突后沿用新版本保留开关', () => {
  const draft = pick('site', { ...siteConfig, qrCodes: siteConfig.qrCodes.slice().reverse() })
  expect(draft.qrCodes[0].id).toBe('q0')
  expect(draft).not.toHaveProperty('features')
  draft.siteName = '演示'
  const value = payload(
    'site',
    { ...siteConfig, features: { adReward: true, followReward: false } },
    draft,
  )
  expect(value).toMatchObject({ features: { adReward: true }, siteName: '演示' })
  expect(value).not.toHaveProperty('updatedBy')
})
test('站点必填与热词边界，反馈拒绝含凭据、非 HTTPS 和邮件参数', () => {
  expect(siteProblem(siteConfig)).toBe('')
  expect(siteProblem({ ...siteConfig, qrCodes: Array(21).fill(siteConfig.qrCodes[0]) })).toContain(
    '二维码',
  )
  expect(siteProblem({ ...siteConfig, siteName: '' })).toContain('名称')
  expect(siteProblem({ ...siteConfig, disclaimer: '' })).toContain('免责声明')
  expect(siteProblem({ ...siteConfig, hotKeywords: Array(21).fill('a') })).toContain('20')
  expect(siteProblem({ ...siteConfig, hotKeywords: ['a'.repeat(51)] })).toContain('50')
  for (const target of [
    'http://x.test',
    'https://me@x.test',
    'https://x.test/a b',
    'test@ex.cn?cc=someone',
    'bad/email@x.test',
  ]) {
    expect(feedbackHref(target)).toBe('')
    expect(siteProblem({ ...siteConfig, feedbackTarget: target })).toContain('反馈')
  }
  expect(feedbackHref('team@ex.test')).toBe('mailto:team@ex.test')
})

test('配置序号不连续时新入口排在末尾', async () => {
  const { newCode } = await import('@/views/admin/site/qr')
  expect(newCode([{ ...siteConfig.qrCodes[0], order: 8 }]).order).toBe(9)
  expect(newCode([]).order).toBe(1)
})
