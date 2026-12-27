// 只移动选项所在的滚动区域，避免从卡片筛选时意外带动页面滚动。
export function revealChoice(root: HTMLElement, index?: number) {
  const active =
    index === undefined
      ? root.querySelector<HTMLElement>('[aria-pressed=true]')
      : (root.children[index] as HTMLElement | undefined)
  if (!active) return
  const { offsetLeft: x, offsetWidth: w, offsetTop: y, offsetHeight: h } = active
  if (x < root.scrollLeft || x + w > root.scrollLeft + root.clientWidth - 14)
    root.scrollLeft = x - (root.clientWidth - w) / 2
  if (y < root.scrollTop || y + h > root.scrollTop + root.clientHeight)
    root.scrollTop = y - (root.clientHeight - h) / 2
}
