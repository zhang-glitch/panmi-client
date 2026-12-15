import { createRouter, createWebHistory } from 'vue-router'
import { adminRoute } from './admin'
import { portalRoute } from './portal'

export const router = createRouter({
  history: createWebHistory(),
  routes: [portalRoute, adminRoute, { path: '/:pathMatch(.*)*', redirect: '/' }],
  scrollBehavior(_to, _from, saved) {
    return saved || { top: 0 }
  },
})
