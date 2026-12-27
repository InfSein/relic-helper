export interface GitHubReleaseAsset {
  id: number
  name: string
  size: number
  download_count: number
  browser_download_url: string
  updated_at?: string
}

export interface GitHubRelease {
  tag_name: string
  name: string
  html_url: string
  published_at: string
  body?: string
  assets: GitHubReleaseAsset[]
}

export const GITHUB_OWNER_REPO = 'InfSein/relic-helper'
export const GHFAST_MIRROR_PREFIX = 'https://ghfast.top/'
export const LATEST_RELEASE_API_URL = `https://api.github.com/repos/${GITHUB_OWNER_REPO}/releases/latest`
export const LATEST_RELEASE_PAGE_URL = `https://github.com/${GITHUB_OWNER_REPO}/releases/latest`

/**
 * 为 GitHub 下载地址拼接 ghfast.top 镜像加速前缀；关闭镜像时返回原始链接。
 */
export function buildAcceleratedUrl(rawUrl: string, useMirror = true): string {
  if (!rawUrl || !useMirror) return rawUrl
  if (rawUrl.startsWith(GHFAST_MIRROR_PREFIX)) return rawUrl
  if (rawUrl.startsWith('https://github.com/') || rawUrl.startsWith('https://raw.githubusercontent.com/')) {
    return `${GHFAST_MIRROR_PREFIX}${rawUrl}`
  }
  return rawUrl
}

/**
 * 从 GitHub Release 资产列表中识别 Windows 安装程序。
 */
export function findWindowsInstallerAsset(
  assets: readonly GitHubReleaseAsset[],
): GitHubReleaseAsset | null {
  const lower = (asset: GitHubReleaseAsset) => asset.name.toLowerCase()

  return (
    assets.find((a) => {
      const name = lower(a)
      return name.endsWith('.exe') && name.includes('setup') && name.includes('amd64')
    }) ??
    assets.find((a) => {
      const name = lower(a)
      return name.endsWith('.exe') && name.includes('setup')
    }) ??
    assets.find((a) => lower(a).endsWith('.exe')) ??
    null
  )
}

/**
 * 格式化文件大小为易读文本。
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return ''
  const units = ['B', 'KB', 'MB', 'GB']
  let size = bytes
  let unitIdx = 0
  while (size >= 1024 && unitIdx < units.length - 1) {
    size /= 1024
    unitIdx += 1
  }
  return `${size.toFixed(unitIdx === 0 ? 0 : 1)} ${units[unitIdx]}`
}

/**
 * 将 ISO 时间字符串格式化为 YYYY-MM-DD。
 */
export function formatReleaseDate(isoString: string): string {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
