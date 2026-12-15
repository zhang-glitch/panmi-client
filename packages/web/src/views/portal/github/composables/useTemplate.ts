import { computed, ref, watch, type Ref } from 'vue'
import { useSessionStore } from '@/stores/session'
import { read } from '@/utils/storage'
import { validTemplate, type Template } from '@/modules/github/ranking'

// 按身份与稳定榜单 ID 隔离；只保存模板，不保存榜单内容或管理草稿。
export function useTemplate(id: Ref<string>, fallback: Ref<string>) {
  const session = useSessionStore()
  const key = computed(() => 'panmi-github-theme:' + JSON.stringify([session.user?.id, id.value]))
  const memory = new Map<string, string>()
  const personal = ref('')
  const temporary = ref(false)
  watch(
    key,
    (k) => {
      const value = memory.get(k) ?? read(k)
      personal.value = validTemplate(value) ? value : ''
    },
    { immediate: true },
  )
  const selected = computed<Template>(() =>
    validTemplate(personal.value)
      ? personal.value
      : validTemplate(fallback.value)
        ? fallback.value
        : 'paper',
  )
  function choose(value: string) {
    const k = key.value
    personal.value = value === fallback.value ? '' : value
    memory.set(k, personal.value)
    try {
      if (personal.value) localStorage.setItem(k, personal.value)
      else localStorage.removeItem(k)
      temporary.value = false
    } catch {
      temporary.value = true
    }
  }
  return { personal, selected, choose, temporary }
}
