import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { syncMyGoChangelog } from './scripts/build-web.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootPkg = JSON.parse(
  readFileSync(path.resolve(__dirname, '../package.json'), 'utf8'),
) as { version?: string; license?: string }

// 同步根目录 CHANGELOG.md 为 MyGo 可解析的标准版本标题格式
syncMyGoChangelog()

const version = String(rootPkg.version || '0.1.0').replace(/^v/i, '')

export default {
  name: '肝武Helper',
  slug: 'relic-helper',
  identifier: 'io.github.infsein.relichelper',
  version,
  copyright: '© 2026 InfSein',
  publisher: 'InfSein',
  license: rootPkg.license || 'MIT',
  icon: 'resources/icon.png',

  devUrl: 'http://localhost:5173',
  devCommand: 'npm --prefix .. run dev',
  buildCommand: 'node scripts/build-web.mjs',
  frontendDist: '../dist',
  // 将自动生成的客户端绑定输出至忽略目录，前端通过 src/utils/mygo-bridge.ts 直接调用 window.mygo
  bindings: '.mygo/mygo.generated.ts',
  out: 'build',

  // 声明支持的多语言目录，使 Windows 安装程序、系统弹窗与 WebView2 右键菜单均自动跟随用户系统语言
  i18n: {
    dir: 'locales',
    source: 'zh-Hans',
  },

  updates: {
    publicKey: 'Ak9xRtHysJ2N3Uz8w4WtdppAOqvVHClCj4ZVBfHqVJo=',
    github: 'InfSein/relic-helper',
    changelog: '.mygo/CHANGELOG.mygo.md',
    deltas: 3,
  },

  windows: {
    displayName: '肝武Helper',
  },
}
