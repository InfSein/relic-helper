import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const clientDir = path.resolve(__dirname, '..')

const [mode = 'build', ...extraArgs] = process.argv.slice(2)

/**
 * 若未显式传入 MYGO_UPDATER_PRIVATE_KEY 环境变量，尝试读取本机默认保存的更新签名私钥，
 * 让本地 `npm run client:build` 也能开箱即用生成带签名的自动更新产物。
 */
function resolveUpdaterPrivateKey() {
  const fromEnv = process.env.MYGO_UPDATER_PRIVATE_KEY?.trim()
  if (fromEnv) return fromEnv

  const appData = process.env.APPDATA
  if (!appData) return ''

  const defaultKeyPath = path.join(appData, 'relic-helper-signing', 'mygo-update.key')
  if (!existsSync(defaultKeyPath)) return ''

  return readFileSync(defaultKeyPath, 'utf8').trim()
}

function runMyGo(args, env) {
  const result = spawnSync('go', ['tool', 'mygo', ...args], {
    cwd: clientDir,
    stdio: 'inherit',
    env,
  })
  if (result.error) {
    console.error(`[client-cli] 启动 Go / MyGo 失败: ${result.error.message}`)
    process.exit(1)
  }
  process.exit(result.status ?? 1)
}

if (mode === 'dev') {
  runMyGo(['dev', ...extraArgs], process.env)
} else if (mode === 'build') {
  const hasPlatformArg = extraArgs.some((arg) => arg === '-platform' || arg.startsWith('-platform='))
  const buildArgs = ['build', ...(hasPlatformArg ? [] : ['-platform', 'windows/amd64']), ...extraArgs]
  const privateKey = resolveUpdaterPrivateKey()

  const env = { ...process.env }
  if (privateKey) {
    env.MYGO_UPDATER_PRIVATE_KEY = privateKey
  } else {
    console.warn('[client-cli] 未检测到更新签名私钥（MYGO_UPDATER_PRIVATE_KEY），本次将仅打包 Windows 安装包，不生成自动更新签名清单。')
  }

  runMyGo(buildArgs, env)
} else {
  console.error(`[client-cli] 不支持的子命令: ${mode}（仅支持 dev / build）`)
  process.exit(1)
}
