import './styles/element'
import './styles/index.css'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'

// 弹窗自动聚焦和还焦会沿用上一次的键盘焦点状态，按当前输入方式显示提示。
document.addEventListener(
  'pointerdown',
  () => {
    document.documentElement.dataset.pointer = ''
  },
  true,
)
document.addEventListener(
  'keydown',
  (event) => {
    if (event.key === 'Tab' || event.key.startsWith('Arrow'))
      delete document.documentElement.dataset.pointer
  },
  true,
)

createApp(App).use(createPinia()).use(router).mount('#app')
