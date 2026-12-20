import { ElMessageBox, ElSelect } from 'element-plus'
import { vi } from 'vitest'
import { nextTick } from 'vue'
import type { VueWrapper } from '@vue/test-utils'

export function mockConfirm() {
  const decide = vi.fn(() => true)
  vi.spyOn(ElMessageBox, 'confirm').mockImplementation(async () => {
    if (!decide()) throw 'cancel'
    return 'confirm' as Awaited<ReturnType<typeof ElMessageBox.confirm>>
  })
  return decide
}

export async function choose(
  view: Pick<VueWrapper, 'findAllComponents'>,
  value: string | boolean | number,
  index: number | string = 0,
  scope = '',
) {
  const fields = view.findAllComponents(ElSelect).filter((item) => !scope || item.element.closest(scope))
  const field =
    typeof index === 'number' ? fields[index] : fields.find((x) => x.props('ariaLabel') === index)!
  field.vm.$emit('update:modelValue', value)
  field.vm.$emit('change', value)
  await nextTick()
}
