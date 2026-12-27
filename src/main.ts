import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { configure } from 'vue-gtag'

import App from './App.vue'
import router from './router'
import { isMyGoClient } from './utils/mygo-bridge'

import './assets/main.css'

const app = createApp(App)

app.use(createPinia())
app.use(router)

// 客户端支持离线运行，跳过第三方网页统计脚本初始化
if (!isMyGoClient()) {
  try {
    configure({
      tagId: 'G-FB5YHYF0ST',
      pageTracker: {
        router,
      }
    })
  } catch (e) {
    console.warn('gtag init failed:\n', e)
  }
}

app.mount('#app')
