import type { RouteRecordRaw } from 'vue-router'
import PortalLayout from '@/layouts/portal/PortalLayout.vue'
import HomeView from '@/views/portal/home/HomeView.vue'

// 仅在门户内加载导航、底栏和页面缓存。管理专区注册为同级路由。
export const portalRoute: RouteRecordRaw = {
  path: '/',
  component: PortalLayout,
  children: [
    { path: '', name: 'home', component: HomeView },
    { path: 'faq', name: 'faq', component: () => import('@/views/portal/faq/FaqView.vue') },
    {
      path: 'search',
      name: 'search',
      component: () => import('@/views/portal/search/SearchView.vue'),
      beforeEnter: (to) =>
        typeof to.query.keyword === 'string' && to.query.keyword.trim() ? true : { name: 'home' },
    },
    {
      path: 'resource/:id',
      name: 'resource',
      component: () => import('@/views/portal/resource/ResourceView.vue'),
      props: true,
    },
    { path: 'tools', name: 'tools', component: () => import('@/views/portal/tools/ToolsView.vue') },
    { path: 'github', name: 'github', component: () => import('@/views/portal/github/GithubView.vue') },
    { path: 'points', redirect: { name: 'account' } },
    {
      path: 'account',
      name: 'account',
      component: () => import('@/views/portal/account/AccountView.vue'),
    },
  ],
}
