import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: { tsconfigPaths: true },
  envDir: '../..',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // 保留浏览器 Host，供本机 API 对照 Origin 校验同源请求。
    proxy: { '/api': { target: 'http://127.0.0.1:3300', changeOrigin: false, xfwd: true } },
  },
})
