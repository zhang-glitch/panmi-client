// 开发包的短期配对信息仅供本机调试，发布包始终为 null。
export const local: {
  pair: string
  path: string
  label: string
  switchLabel: string
  accounts: { account: string; label: string }[]
} | null = null
export const preview: { pair: string } | null = null
export const apiBase: string = ''
