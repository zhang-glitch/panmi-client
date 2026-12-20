// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { ElDatePicker, ElMessageBox } from 'element-plus'
import { mount } from '@vue/test-utils'
import { useConfirm } from '@/components/useConfirm'
import AppInput from '@/components/AppInput.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import AppRadioGroup from '@/components/AppRadioGroup.vue'
import AppDatePicker from '@/components/AppDatePicker.vue'
import { mountLogic, setupWeb } from '../setup'

setupWeb()

test('确认框防止重入，页面卸载时取消等待且不会阻塞新页面', async () => {
  const { state: ask, unmount } = mountLogic(useConfirm)
  const close = vi.spyOn(ElMessageBox, 'close')
  const confirm = vi.spyOn(ElMessageBox, 'confirm').mockReturnValueOnce(new Promise(() => {}))
  const first = ask('确认删除？')
  expect(await ask('重复操作')).toBe(false)
  unmount()
  expect(await first).toBe(false)
  expect(close).toHaveBeenCalledOnce()
  expect(await ask('旧页面')).toBe(false)
  const next = mountLogic(useConfirm).state
  confirm.mockRejectedValueOnce('close').mockRejectedValueOnce(Error('弹窗异常'))
  expect(await next('取消')).toBe(false)
  await expect(next('出错')).rejects.toThrow('弹窗异常')
})

test('日期组件清空后回传空字符串，选择日期保留日历原值', async () => {
  const view = mount(AppDatePicker, { props: { modelValue: '', ariaLabel: '测试日期' } })
  const picker = view.getComponent(ElDatePicker)
  picker.vm.$emit('update:modelValue', '2099-02-01')
  picker.vm.$emit('update:modelValue', null)
  expect(view.emitted('update:modelValue')).toEqual([['2099-02-01'], ['']])
})

test('统一控件保留约束、数字类型、文本裁剪和禁用状态', async () => {
  const view = mount({
    components: { AppInput, AppTextarea, AppSwitch, AppRadioGroup },
    data: () => ({ quantity: 1, memo: '', active: false, kind: 'a' }),
    template: `<form>
      <AppInput type="number" required min="1" max="9" v-model.number="quantity" />
      <AppTextarea maxlength="40" v-model.trim="memo" />
      <AppSwitch aria-label="启用" v-model="active" disabled />
      <AppRadioGroup :options="{a:'甲',b:'乙'}" v-model="kind" disabled />
    </form>`,
  })
  const quantity = view.get<HTMLInputElement>('.el-input__inner')
  await quantity.setValue('10')
  expect(quantity.element.validity.rangeOverflow).toBe(true)
  await quantity.setValue('3')
  expect(view.vm.quantity).toBe(3)
  await view.get('.el-textarea__inner').setValue('  备注  ')
  expect(view.vm.memo).toBe('备注')
  expect(view.get('.el-switch input').attributes('disabled')).toBeDefined()
  expect(view.findAll('.el-radio input:disabled')).toHaveLength(2)
})
