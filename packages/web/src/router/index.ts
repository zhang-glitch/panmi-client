import { createRouter, createWebHistory } from 'vue-router'
import { portalRoute } from './portal'

export const router = createRouter({
  history: createWebHistory(),
  routes: [portalRoute, { path: '/:pathMatch(.*)*', redirect: '/' }],
  scrollBehavior(_to, _from, saved) {
    return saved || { top: 0 }
  },
})
