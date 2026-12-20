import { createRouter, createWebHistory } from 'vue-router'
import { adminRoute } from './admin'
import { portalRoute } from './portal'

export const router = createRouter({
  history: createWebHistory(),
  routes: [portalRoute, adminRoute, { path: '/:pathMatch(.*)*', redirect: '/' }],
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    if (to.path === from.path && (to.name === 'account' || to.name === 'github')) return false
    return { top: 0 }
  },
})
