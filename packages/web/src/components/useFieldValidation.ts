import { onMounted, onBeforeUnmount, ref, useId, type Ref } from 'vue'
type Field = HTMLInputElement | HTMLTextAreaElement
type FieldRef = { input?: HTMLInputElement; textarea?: HTMLTextAreaElement }
type Hint = string | ((input: Field) => string)
function message(input: Field, hint?: Hint) {
  const state = input.validity
  const blank =
    input.required && input.value !== '' && !input.value.trim() && !!input.closest('.admin-shell')
  if (state.valid && !blank) return ''
  if (typeof hint === 'function') return hint(input)
  if (state.badInput) return '请输入有效数字'
  if (state.valueMissing || blank) {
    const label = input.labels?.[0]
    const caption =
      label?.querySelector('.required-label')?.textContent ||
      (label &&
        Array.from(label.childNodes).find(
          (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
        )?.textContent)
    const name = (input.getAttribute('aria-label') || caption || '').split('（')[0].trim()
    return name ? '请输入' + name : '请填写此项'
  }
  if (state.patternMismatch) return hint || '请按要求填写，不能只输入空格'
  if (input instanceof HTMLInputElement) {
    if (state.rangeOverflow || state.rangeUnderflow) {
      if (state.rangeUnderflow && input.max === String(Number.MAX_SAFE_INTEGER))
        return '数值不能小于 ' + input.min
      if (input.min && input.max) return '请输入 ' + input.min + ' 至 ' + input.max + ' 之间的数值'
      return state.rangeUnderflow ? '数值不能小于 ' + input.min : '数值不能大于 ' + input.max
    }
    if (state.stepMismatch)
      return input.step && input.step !== '1' ? '请输入符合步长要求的数值' : '请输入整数'
    if (input.type === 'url') return '请填写完整网址，例如 https://example.com'
    if (input.type === 'email') return '请填写有效的邮箱地址'
  }
  return '请检查输入内容'
}
// 使用原有的 min、max、required 等约束，把浏览器气泡替换为关联到字段的中文错误。
export function useFieldValidation(field: Ref<FieldRef | undefined>, hint?: Hint) {
  const problem = ref('')
  const errorId = useId()
  let input: Field | undefined
  function update() {
    if (!input || (input.getAttribute('aria-invalid') === 'true' && !problem.value)) return
    problem.value = message(input, hint)
    if (problem.value) {
      input.setAttribute('aria-invalid', 'true')
      input.setAttribute('aria-errormessage', errorId)
    } else {
      input.removeAttribute('aria-invalid')
      input.removeAttribute('aria-errormessage')
    }
  }
  function onBlur() {
    // 由业务层自行校验的表单跳过。后台禁用提交时，离开已编辑的字段也要说明原因。
    if (
      input?.form?.noValidate ||
      (input?.form &&
        input.validity.valueMissing &&
        !problem.value &&
        !(touched && input.closest('.admin-shell')))
    )
      return
    update()
  }
  let touched = false
  function edited() {
    touched = true
    clear()
  }
  function clear() {
    if (problem.value) update()
  }
  function invalid(event: Event) {
    event.preventDefault()
    update()
    const form = input?.form
    // 读取原生有效性，避免在 invalid 事件内再次触发校验。只让首个错误字段获得焦点。
    if (!form) return
    for (const field of form.elements) {
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) continue
      if (!field.willValidate || field.validity.valid) continue
      if (field === input) field.focus()
      break
    }
  }
  function resetError() {
    touched = false
    if (!input || !problem.value) return
    problem.value = ''
    input.removeAttribute('aria-invalid')
    input.removeAttribute('aria-errormessage')
  }
  onMounted(() => {
    input = field.value?.input ?? field.value?.textarea
    input?.addEventListener('invalid', invalid)
    input?.closest('dialog')?.addEventListener('close', resetError)
    input?.addEventListener('blur', onBlur)
    input?.addEventListener('input', edited)
  })
  onBeforeUnmount(() => {
    input?.removeEventListener('invalid', invalid)
    input?.closest('dialog')?.removeEventListener('close', resetError)
    input?.removeEventListener('blur', onBlur)
    input?.removeEventListener('input', edited)
  })
  return { problem, errorId, clear }
}
