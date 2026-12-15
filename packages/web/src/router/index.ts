import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/home/HomeView.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    {
      path: '/search',
      name: 'search',
      component: () => import('@/views/search/SearchView.vue'),
      beforeEnter: (to) =>
        typeof to.query.keyword === 'string' && to.query.keyword.trim() ? true : { name: 'home' },
    },
    {
      path: '/resource/:id',
      name: 'resource',
      component: () => import('@/views/resource/ResourceView.vue'),
      props: true,
    },
    { path: '/tools', name: 'tools', component: () => import('@/views/tools/ToolsView.vue') },
    { path: '/github', name: 'github', component: () => import('@/views/github/GithubView.vue') },
    { path: '/points', name: 'account', component: () => import('@/views/account/AccountView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior(_to, _from, saved) {
    return saved || { top: 0 }
  },
})
