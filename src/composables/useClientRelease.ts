import { computed, onMounted, onUnmounted, readonly, shallowRef } from 'vue'
import {
  findWindowsInstallerAsset,
  formatFileSize,
  formatReleaseDate,
  LATEST_RELEASE_API_URL,
  type GitHubRelease,
} from '@/utils/github-release'

/**
 * 拉取并管理 GitHub 最新 Release 中的 Windows 客户端安装包信息与镜像加速开关。
 */
export function useClientRelease() {
  const loading = shallowRef(false)
  const errorMessage = shallowRef<string | null>(null)
  const useMirror = shallowRef(true)
  const release = shallowRef<GitHubRelease | null>(null)

  let activeController: AbortController | null = null

  const windowsAsset = computed(() =>
    findWindowsInstallerAsset(release.value?.assets ?? []),
  )
  const latestTag = computed(() => release.value?.tag_name ?? '')
  const publishedDate = computed(() =>
    formatReleaseDate(release.value?.published_at ?? ''),
  )
  const fileSizeText = computed(() =>
    windowsAsset.value ? formatFileSize(windowsAsset.value.size) : '',
  )

  async function refresh() {
    activeController?.abort()
    const controller = new AbortController()
    activeController = controller

    loading.value = true
    errorMessage.value = null

    try {
      const response = await fetch(LATEST_RELEASE_API_URL, {
        signal: controller.signal,
        headers: {
          Accept: 'application/vnd.github+json',
        },
      })

      if (!response.ok) {
        if (response.status === 403) {
          throw new Error('GitHub 接口请求受限，请稍后重试或直接前往 Release 页面。')
        }
        throw new Error(`无法获取版本信息（HTTP ${response.status}）`)
      }

      release.value = (await response.json()) as GitHubRelease
    } catch (err) {
      if ((err as Error).name === 'AbortError') return
      errorMessage.value = err instanceof Error ? err.message : '网络连接失败，请稍后重试。'
      console.warn('[useClientRelease] 获取最新版本失败:', err)
    } finally {
      if (activeController === controller) {
        loading.value = false
      }
    }
  }

  function setUseMirror(enabled: boolean) {
    useMirror.value = enabled
  }

  onMounted(() => {
    void refresh()
  })

  onUnmounted(() => {
    activeController?.abort()
    activeController = null
  })

  return {
    loading: readonly(loading),
    errorMessage: readonly(errorMessage),
    useMirror: readonly(useMirror),
    release: readonly(release),
    windowsAsset,
    latestTag,
    publishedDate,
    fileSizeText,
    refresh,
    setUseMirror,
  }
}
