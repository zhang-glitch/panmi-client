import type { RouteRecordRaw } from 'vue-router'
// 入口按需加载。路由匹配不授予权限，受保护组件在身份确认后才挂载。
export const adminRoute: RouteRecordRaw = {
  path: '/admin',
  name: 'admin',
  component: () => import('@/layouts/admin/AdminLayout.vue'),
  children: [
    { path: '', name: 'admin-home', redirect: '/admin/sources' },
    {
      path: 'sources',
      name: 'admin-sources',
      component: () => import('@/views/admin/sources/SourcesView.vue'),
    },
    { path: 'search', component: () => import('@/views/admin/search/SearchView.vue') },
    { path: 'limits', component: () => import('@/views/admin/limits/LimitsView.vue') },
    { path: 'rules', component: () => import('@/views/admin/rules/RulesView.vue') },
    { path: 'tools', component: () => import('@/views/admin/tools/ToolsView.vue') },
    { path: 'rankings', component: () => import('@/views/admin/rankings/RankingsView.vue') },
    { path: 'users', component: () => import('@/views/admin/users/UsersView.vue') },
    { path: 'codes', component: () => import('@/views/admin/codes/CodesView.vue') },
    { path: 'review', component: () => import('@/views/admin/review/ReviewView.vue') },
    { path: 'site', component: () => import('@/views/admin/site/SiteView.vue') },
    { path: 'stats', component: () => import('@/views/admin/stats/StatsView.vue') },
    { path: 'reports', component: () => import('@/views/admin/reports/ReportsView.vue') },
  ],
}
