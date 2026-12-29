import { expect, type Locator } from '@playwright/test'

export async function expectLinkHover(action: Locator) {
  await action.hover()
  // 等待可能存在的过渡结束，避免在背景仍透明的第一帧误判。
  const actual = await action.evaluate(async (el) => {
    await Promise.allSettled(el.getAnimations().map((a) => a.finished))
    const style = getComputedStyle(el)
    return {
      cursor: style.cursor,
      background: style.backgroundColor,
      before: getComputedStyle(el, '::before').backgroundColor,
      filter: style.filter,
      translate: style.translate,
      decoration: style.textDecorationLine,
    }
  })
  expect(actual, action.toString()).toEqual({
    cursor: 'pointer',
    background: 'rgba(0, 0, 0, 0)',
    before: 'rgba(0, 0, 0, 0)',
    filter: 'none',
    translate: 'none',
    decoration: 'none',
  })
}
