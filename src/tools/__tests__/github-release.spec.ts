import { describe, expect, it } from 'vitest'
import {
  buildAcceleratedUrl,
  findWindowsInstallerAsset,
  formatFileSize,
  formatReleaseDate,
  type GitHubReleaseAsset,
} from '@/utils/github-release'

describe('github-release utils', () => {
  it('wraps GitHub release links with ghproxy.io mirror prefix', () => {
    const raw = 'https://github.com/InfSein/relic-helper/releases/download/v0.7.0/relic-helper-setup-0.7.0-amd64.exe'
    expect(buildAcceleratedUrl(raw, true)).toBe(`https://ghproxy.io/${raw}`)
    expect(buildAcceleratedUrl(raw, false)).toBe(raw)
    expect(buildAcceleratedUrl(`https://ghproxy.io/${raw}`, true)).toBe(`https://ghproxy.io/${raw}`)
  })

  it('matches Windows amd64 installer from release assets', () => {
    const assets: GitHubReleaseAsset[] = [
      {
        id: 1,
        name: 'page.zip',
        size: 1_500_000,
        download_count: 10,
        browser_download_url: 'https://github.com/InfSein/relic-helper/releases/download/v0.7.0/page.zip',
      },
      {
        id: 2,
        name: 'relic-helper-setup-0.7.0-amd64.exe',
        size: 6_200_000,
        download_count: 25,
        browser_download_url: 'https://github.com/InfSein/relic-helper/releases/download/v0.7.0/relic-helper-setup-0.7.0-amd64.exe',
      },
      {
        id: 3,
        name: 'update-windows-amd64.json',
        size: 1024,
        download_count: 50,
        browser_download_url: 'https://github.com/InfSein/relic-helper/releases/download/v0.7.0/update-windows-amd64.json',
      },
    ]

    const matched = findWindowsInstallerAsset(assets)
    expect(matched?.name).toBe('relic-helper-setup-0.7.0-amd64.exe')
  })

  it('formats byte sizes and ISO release dates cleanly', () => {
    expect(formatFileSize(0)).toBe('')
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(1024 * 1024 * 6.2)).toBe('6.2 MB')
    expect(formatReleaseDate('2026-12-26T08:00:00Z')).toMatch(/^2026-12-2[67]$/)
  })
})
