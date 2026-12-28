import { computed, reactive, ref } from 'vue'
import { ApiError } from '@panmi/shared'
import type { ToolInput } from '@/api/tools'

export const attributes = [
  ['免费', '部分免费', '付费'],
  ['无需注册', '需注册'],
]

// 投稿与管理编辑使用相同的输入、标签和字段约束。由调用方指定要编辑的版本。
export function useToolDraft(source?: ToolInput) {
  const draft = reactive({
    name: source?.name ?? '',
    url: source?.url ?? '',
    category: source?.category ?? '',
    description: source?.description ?? '',
    tags: source?.tags.join('，') ?? '',
  })
  const tags = computed(() => [
    ...new Set(
      draft.tags
        .split(/[,，]/)
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ])
  function toggle(tag: string) {
    draft.tags = (
      tags.value.includes(tag) ? tags.value.filter((t) => t !== tag) : tags.value.concat(tag)
    ).join('，')
  }
  const initial = JSON.stringify(draft)
  const dirty = computed(() => JSON.stringify(draft) !== initial)

  const submitted = ref(false)
  const issues = computed(() => ({
    name: draft.name.trim() ? '' : '请填写名称',
    url:
      /^https?:\/\//i.test(draft.url) && URL.canParse(draft.url)
        ? ''
        : draft.url.trim()
          ? '请填写完整的 HTTP 或 HTTPS 网址'
          : '请填写工具网址',
    category: draft.category ? '' : '请选择分类',
    description: draft.description.trim() ? '' : '请填写工具简介',
    tags: attributes.some((group) => group.filter((item) => tags.value.includes(item)).length > 1)
      ? '标签中有互相冲突的使用条件，请只保留一项'
      : '',
  }))
  function validate() {
    submitted.value = true
    return Object.values(issues.value).some(Boolean)
  }
  return { draft, tags, toggle, dirty, validate, submitted, issues }
}
// 网址是否占用由服务端在写入时判定，409 判重和版本冲突有不同的恢复方式。
export function urlProblem(e: unknown) {
  if (
    e instanceof ApiError &&
    (e.code === 'TOOL_DUPLICATE' || e.code === 'URL_BLOCKED' || e.fields?.url)
  )
    return e.fields?.url || e.message
  return ''
}
