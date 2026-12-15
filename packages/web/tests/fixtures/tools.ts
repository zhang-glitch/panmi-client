export const tool = {
  name: '画板',
  url: 'https://example.test/',
  description: '画图',
  category: 'pic',
  tags: ['图像'],
}
export const entry = {
  id: 'a/b',
  revision: 4,
  approved: tool,
  createdAt: '2026-02-01T00:00:00Z',
  visible: true,
  status: 'approved' as const,
}
