// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { ElDatePicker, ElMessageBox } from 'element-plus'
import { mount, flushPromises } from '@vue/test-utils'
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
  expect(view.get('input').element.required).toBe(false)
  const picker = view.getComponent(ElDatePicker)
  picker.vm.$emit('update:modelValue', '2099-02-01')
  picker.vm.$emit('update:modelValue', null)
  expect(view.emitted('update:modelValue')).toEqual([['2099-02-01'], ['']])
})

test('必填日期与普通输入框共用错误提示，日历选择后解除关联', async () => {
  const view = mount(AppDatePicker, { props: { modelValue: '', ariaLabel: '有效至', required: true } })
  const input = view.get('input')
  expect(input.element.reportValidity()).toBe(false)
  await flushPromises()
  const error = view.get('.input-problem')
  expect(error.text()).toBe('请选择日期')
  expect(input.attributes('aria-errormessage')).toBe(error.attributes('id'))
  await view.setProps({ modelValue: '2099-02-01' })
  expect(input.element.validity.valid).toBe(true)
  expect(view.find('.input-problem').exists()).toBe(false)
  expect(input.attributes('aria-errormessage')).toBeUndefined()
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

test.each([
  ['text', {}, '', '请填写此项'],
  ['text', { pattern: '[a-z]+' }, '3', '请按要求填写'],
  ['text', { pattern: '[a-z]+', validationHint: '只允许小写' }, 'A', '只允许小写'],
  ['number', { min: '1', max: String(Number.MAX_SAFE_INTEGER) }, '0', '数值不能小于 1'],
  ['number', { min: '3' }, '2', '数值不能小于 3'],
  ['number', { max: '3' }, '4', '数值不能大于 3'],
  ['number', { step: '2' }, '3', '步长'],
  ['number', {}, '2.3', '整数'],
  ['email', {}, 'a', '邮箱地址'],
  ['url', {}, 'a', '完整网址'],
])('原生 %s 约束 %j 错误由控件展示', async (type, attrs, value, hint) => {
  const view = mount(AppInput, { attrs: { type, required: true, ...attrs } })
  const input = view.get('input')
  input.element.value = value
  await input.trigger('blur')
  expect(view.get('[role=alert]').text()).toContain(hint)
  expect(input.attributes('aria-errormessage')).toBe(view.get('[role=alert]').attributes('id'))
})

test('首个无效字段获得焦点，修正后清除错误，不覆盖业务层的错误', async () => {
  const view = mount(
    {
      components: { AppInput, AppTextarea },
      template:
        '<form><button>提交</button><input/><AppInput type="number"/><AppTextarea required/></form>',
    },
    { attachTo: document.body },
  )
  const field = view.get<HTMLInputElement>('.app-input input')
  const area = view.get('textarea')
  Object.defineProperty(field.element, 'validity', { value: { badInput: true }, configurable: true })
  await field.trigger('blur')
  expect(view.get('[role=alert]').text()).toBe('请输入有效数字')
  Reflect.deleteProperty(field.element, 'validity')
  field.element.required = true
  view.get('form').element.checkValidity()
  expect(document.activeElement).toBe(field.element)
  field.element.required = false
  expect(view.get('form').element.checkValidity()).toBe(false)
  await view.vm.$nextTick()
  expect(document.activeElement).toBe(area.element)
  expect(view.text()).toContain('请填写此项')
  area.element.value = '说明'
  area.element.setCustomValidity('custom')
  await area.trigger('blur')
  expect(view.text()).toContain('请检查输入内容')
  area.element.setCustomValidity('')
  await area.trigger('input')
  area.element.setAttribute('aria-invalid', 'true')
  await area.setValue('')
  await area.trigger('blur')
  // 空必填字段失焦会延迟校验，提交触发原生 invalid 后仍应保留业务错误。
  await area.trigger('invalid')
  expect(area.attributes('aria-invalid')).toBe('true')
  expect(area.attributes('aria-errormessage')).toBeUndefined()
  expect(view.text()).not.toContain('请填写此项')
})

test('搜索输入只在非合成的回车后收起键盘', async () => {
  const view = mount(AppInput, { props: { dismissOnEnter: true }, attachTo: document.body })
  const input = view.get('input').element
  input.focus()
  for (const event of [
    new Event('keydown'),
    new KeyboardEvent('keydown', { key: 'Tab' }),
    new KeyboardEvent('keydown', { key: 'Enter', isComposing: true }),
    new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229 }),
  ])
    input.dispatchEvent(event)
  expect(document.activeElement).toBe(input)
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  expect(document.activeElement).not.toBe(input)
  input.setCustomValidity('invalid')
  await view.get('input').trigger('blur')
  expect(view.get('[role=alert]').text()).toContain('请检查输入内容')
})

test('危险操作保护外层弹窗，默认聚焦取消且不抢走用户焦点', async () => {
  const modal = document.createElement('dialog')
  modal.open = true
  modal.innerHTML =
    '<div class="app-confirm destructive" tabindex="-1"><div class="el-message-box__btns"><button>取消</button><button>删除</button></div></div>'
  document.body.append(modal)
  const box = modal.querySelector<HTMLElement>('.app-confirm')!
  const [cancel, ok] = modal.querySelectorAll('button')
  const { state: ask, unmount } = mountLogic(useConfirm)
  const raf = vi.fn()
  vi.stubGlobal('requestAnimationFrame', raf)
  vi.spyOn(ElMessageBox, 'confirm').mockReturnValue(new Promise(() => {}))
  const task = ask('确定吗', '删除')
  await flushPromises()
  for (const key of ['Escape', 'Tab']) {
    expect(box.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))).toBe(
      key === 'Tab',
    )
  }
  const focus = raf.mock.calls[0][0]
  ok.focus()
  focus()
  expect(document.activeElement).toBe(ok)
  box.focus()
  focus()
  expect(document.activeElement).toBe(cancel)
  modal.remove()
  focus()
  // 卸载触发清理，未确认时不执行删除。
  unmount()
  expect(await task).toBe(false)
})

test('必填项首次失焦不催填，提交时按字段名提示，关闭弹窗后重置', async () => {
  const view = mount({
    components: { AppInput },
    template: '<dialog><form><label>公告标题<AppInput required /></label></form></dialog>',
  })
  const input = view.get('input')
  await input.trigger('blur')
  expect(view.find('[role=alert]').exists()).toBe(false)
  await view.get('dialog').trigger('close')
  await input.trigger('invalid')
  expect(view.get('[role=alert]').text()).toBe('请输入公告标题')
  await view.get('dialog').trigger('close')
  expect(view.find('[role=alert]').exists()).toBe(false)
  expect(input.attributes('aria-invalid')).toBeUndefined()
})

test('后台已编辑的必填项在清空或只填空格后失焦提示，改正后清除', async () => {
  const view = mount({
    components: { AppInput },
    template: '<div class="admin-shell"><form><label>分类名称<AppInput required /></label></form></div>',
  })
  const input = view.get('input')
  for (const blank of ['   ', '']) {
    if (blank) input.element.value = blank
    else await input.setValue(blank)
    await input.trigger('blur')
    expect(view.get('[role=alert]').text()).toBe('请输入分类名称')
    await input.setValue('阅读')
    expect(view.find('[role=alert]').exists()).toBe(false)
  }
})
