import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const clientDir = path.resolve(__dirname, '..')
const repoRoot = path.resolve(clientDir, '..')

/**
 * 将根目录 CHANGELOG.md 的标题格式（如 `## Version 0.7.0 (2026-12-??)`）
 * 转换为 MyGo 自动更新模块识别的标准格式（`## 0.7.0 (2026-12-??)`），
 * 写入 client/.mygo/CHANGELOG.mygo.md，避免改动项目原有更新日志风格。
 */
export function syncMyGoChangelog() {
  const srcPath = path.join(repoRoot, 'CHANGELOG.md')
  const outDir = path.join(clientDir, '.mygo')
  const outPath = path.join(outDir, 'CHANGELOG.mygo.md')
  mkdirSync(outDir, { recursive: true })

  const pkg = JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8'))
  const currentVersion = String(pkg.version || '0.0.0').replace(/^v/i, '')

  let normalized = ''
  if (existsSync(srcPath)) {
    const raw = readFileSync(srcPath, 'utf8')
    normalized = raw.replace(
      /^##\s+(?:Version\s+|v)?([0-9]+\.[0-9]+(?:\.[0-9]+)?(?:-[\w.]+)?)(.*)$/gim,
      '## $1$2',
    )
  }

  // 若当前版本尚未在 CHANGELOG.md 中编写章节，补充兜底条目防止 mygo build 签名失败
  const versionHeadingRegex = new RegExp(
    `^##\\s+\\[?${currentVersion.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\]?(?:\\s|$)`,
    'm',
  )
  if (!versionHeadingRegex.test(normalized)) {
    const fallback = `## ${currentVersion}\n\n- 常规版本更新与体验优化。\n\n`
    normalized = fallback + normalized
  }

  writeFileSync(outPath, normalized, 'utf8')
  return outPath
}

function ensureGoogleSansInstalled() {
  const fontFile = path.join(
    repoRoot,
    'node_modules',
    '@fontsource-variable',
    'google-sans',
    'files',
    'google-sans-latin-wght-normal.woff2',
  )
  if (!existsSync(fontFile)) {
    throw new Error(
      '缺少 @fontsource-variable/google-sans 字体依赖，请先在项目根目录运行 npm install 后重新构建客户端。',
    )
  }
}

function verifyGoogleSansBundled() {
  const assetsDir = path.join(repoRoot, 'dist', 'assets')
  const files = existsSync(assetsDir) ? readdirSync(assetsDir) : []
  const hasGoogleSans = files.some((name) => /google-sans.*\.woff2$/i.test(name))
  if (!hasGoogleSans) {
    throw new Error(
      '前端构建产物 dist/assets 中未检测到 Google Sans 字体文件（google-sans-*.woff2），请检查 src/assets/styles/font.css 与依赖安装状态。',
    )
  }
}

function buildOfflineFrontend() {
  ensureGoogleSansInstalled()
  syncMyGoChangelog()

  // 构建离线内嵌前端时强制使用根路径 '/'，避免在 GitHub Actions 环境中被设成 '/relic-helper/'
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  execSync(`${npmCmd} run build-only`, {
    cwd: repoRoot,
    stdio: 'inherit',
    env: {
      ...process.env,
      MYGO_CLIENT_BUILD: '1',
    },
  })

  verifyGoogleSansBundled()
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildOfflineFrontend()
}
