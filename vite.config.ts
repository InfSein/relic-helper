import { fileURLToPath, URL } from 'node:url'
import PackageJson from './package.json'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import svgLoader from 'vite-svg-loader'

import AutoImport from 'unplugin-auto-import/vite'
import { NaiveUiResolver } from 'unplugin-vue-components/resolvers'
import Components from 'unplugin-vue-components/vite'

import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  // 客户端内嵌离线构建时强制使用根路径 '/'，网页部署至 GitHub Pages 时保持仓库子路径
  base: process.env.MYGO_CLIENT_BUILD === '1'
    ? '/'
    : (process.env.GITHUB_ACTIONS ? `/${PackageJson.name}/` : '/'),
  plugins: [
    vue(),
    svgLoader(),
    AutoImport({
      imports: [
        'vue', 'vue-router', 'pinia',
        {
          'naive-ui': [
            'useMessage',
          ]
        }
      ],
      dts: 'src/auto-imports.d.ts',
    }),
    Components({
      dirs: ['src/components'],
      deep: true,
      resolvers: [NaiveUiResolver()],
      dts: 'src/components.d.ts',
      directoryAsNamespace: false,
    }),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
})
