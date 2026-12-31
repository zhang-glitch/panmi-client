import { createRouter, createWebHistory } from 'vue-router'
import { adminRoute } from './admin'
import { portalRoute } from './portal'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    portalRoute,
    adminRoute,
    { path: '/about', name: 'author', component: () => import('@/views/author/AuthorView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior(to, from, saved) {
    // 详情返回由搜索页按目标标题复位，避免旧的绝对坐标覆盖动态行高修正。
    if (saved && from.name === 'resource' && to.name === 'search') return false
    if (saved) return saved
    if (
      to.path === '/account' &&
      from.path === to.path &&
      to.query.tab !== from.query.tab &&
      window.matchMedia?.('(max-width: 720px)').matches
    )
      return { top: 0 }
    if (to.path === from.path && (to.name === 'account' || to.name === 'github')) return false
    return { top: 0 }
  },
})
