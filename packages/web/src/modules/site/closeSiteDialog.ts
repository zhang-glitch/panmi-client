export async function closeSiteDialog(el?: HTMLDialogElement) {
  if (!el?.open || el.classList.contains('closing')) return
  el.classList.add('closing')
  // 等实际离场动画结束，原生 close 负责还焦。无动画时同步关闭。
  const exit = el
    .getAnimations?.()
    .filter((a) => 'animationName' in a && a.animationName === 'panmi-dismiss')
  if (exit?.length) await Promise.allSettled(exit.map((a) => a.finished))
  if (el.open) el.close()
  el.classList.remove('closing')
}
