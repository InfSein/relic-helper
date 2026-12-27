<script setup lang="ts">
import { computed } from 'vue'
import {
  DownloadOutlined,
  OpenInNewOutlined,
  RefreshOutlined,
} from '@vicons/material'
import AppLogo from '@/assets/icons/app-logo.png'
import { useClientRelease } from '@/composables/useClientRelease'
import {
  buildAcceleratedUrl,
  LATEST_RELEASE_PAGE_URL,
} from '@/utils/github-release'

const message = useMessage()

const {
  loading,
  errorMessage,
  useMirror,
  release,
  windowsAsset,
  latestTag,
  publishedDate,
  fileSizeText,
  refresh,
  setUseMirror,
} = useClientRelease()

const releasePageUrl = computed(() => release.value?.html_url || LATEST_RELEASE_PAGE_URL)

const downloadUrl = computed(() => {
  if (!windowsAsset.value) return ''
  return buildAcceleratedUrl(windowsAsset.value.browser_download_url, useMirror.value)
})

const versionMeta = computed(() => {
  const parts: string[] = []
  if (latestTag.value) parts.push(latestTag.value)
  if (fileSizeText.value) parts.push(fileSizeText.value)
  if (publishedDate.value) parts.push(publishedDate.value)
  return parts.join(' · ')
})

const primaryButtonLabel = computed(() => {
  if (loading.value) return '正在获取最新版本'
  if (!windowsAsset.value) return '等待新版本发布'
  return '下载 Windows 安装包'
})

function handleDownload() {
  if (!windowsAsset.value || !downloadUrl.value) return
  const link = document.createElement('a')
  link.href = downloadUrl.value
  link.download = windowsAsset.value.name
  link.rel = 'noopener noreferrer'
  link.target = '_blank'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  message.success(`开始下载 ${windowsAsset.value.name}`)
}
</script>

<template>
  <main class="download-stage">
    <section class="download-hero">
      <div class="hero-mark">
        <img
          :src="AppLogo"
          alt="肝武Helper"
          width="64"
          height="64"
          class="hero-icon"
        />
      </div>

      <p v-if="versionMeta" class="hero-fact">{{ versionMeta }}</p>
      <p v-else-if="loading" class="hero-fact">正在同步最新版本…</p>

      <h1 class="hero-title">肝武Helper · Windows 客户端</h1>

      <p class="hero-subtitle">
        支持Windows 10 / 11 (64 位) · 离线可用 · 自动更新
      </p>

      <div class="hero-actions">
        <button
          type="button"
          class="primary-download-btn"
          :disabled="loading || !windowsAsset"
          @click="handleDownload"
        >
          <n-icon :size="19" class="btn-icon">
            <DownloadOutlined />
          </n-icon>
          <span>{{ primaryButtonLabel }}</span>
        </button>
      </div>

      <div v-if="errorMessage" class="hero-notice" role="alert">
        <span>{{ errorMessage }}</span>
        <button type="button" class="notice-action" @click="refresh">
          重试
        </button>
      </div>

      <div class="hero-divider" aria-hidden="true" />

      <div class="hero-meta-bar">
        <div class="file-spec">
          <span v-if="windowsAsset" class="file-name" :title="windowsAsset.name">
            {{ windowsAsset.name }}
          </span>
          <span v-else class="file-name file-name--muted">
            {{ loading ? '加载中…' : '暂无可用安装包' }}
          </span>
        </div>

        <div class="meta-controls">
          <label class="mirror-control">
            <span class="mirror-text">启用国内下载加速</span>
            <n-switch
              :value="useMirror"
              size="small"
              @update:value="setUseMirror"
            />
          </label>

          <a
            :href="releasePageUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="meta-link"
          >
            <span>Github Release</span>
            <n-icon :size="14"><OpenInNewOutlined /></n-icon>
          </a>

          <button
            type="button"
            class="meta-refresh"
            :disabled="loading"
            aria-label="刷新版本"
            @click="refresh"
          >
            <n-icon :size="15" :class="{ 'is-spinning': loading }">
              <RefreshOutlined />
            </n-icon>
          </button>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped>
/* 遵循 taste-skill：中性极简画布、单一主色、清晰字阶、平等左右边距、细腻交互微动效 */
.download-stage {
  min-height: calc(100vh - 180px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px 24px;
}

.download-hero {
  width: 100%;
  max-width: 600px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  animation: hero-enter 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.hero-mark {
  width: 72px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 18px;
  border: 1px solid var(--app-color-border);
  background-color: var(--app-color-background-embedded);
  margin-bottom: 24px;
}

.hero-icon {
  display: block;
  width: 56px;
  height: 56px;
  border-radius: 12px;
}

.hero-fact {
  margin: 0 0 12px;
  font-size: 13px;
  font-weight: 500;
  color: var(--app-color-text-sub);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
}

.hero-title {
  margin: 0;
  font-size: clamp(28px, 3.6vw, 40px);
  font-weight: 600;
  line-height: 1.18;
  letter-spacing: -0.025em;
  color: var(--app-color-text);
}

.hero-subtitle {
  margin: 14px 0 0;
  font-size: 16px;
  line-height: 1.6;
  color: var(--app-color-text-sub);
}

.hero-actions {
  margin-top: 32px;
  width: 100%;
  display: flex;
  justify-content: center;
}

.primary-download-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 240px;
  height: 48px;
  padding: 0 28px;
  border: none;
  border-radius: 10px;
  background-color: var(--app-color-primary);
  color: #ffffff;
  font-size: 16px;
  font-weight: 500;
  letter-spacing: 0.01em;
  cursor: pointer;
  transition: transform 0.16s ease, opacity 0.16s ease, filter 0.16s ease;
}

:global(.theme-dark) .primary-download-btn {
  color: #0b1812;
  font-weight: 600;
}

.primary-download-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  filter: brightness(1.06);
}

.primary-download-btn:active:not(:disabled) {
  transform: translateY(0) scale(0.985);
}

.primary-download-btn:focus-visible {
  outline: 2px solid var(--app-color-primary);
  outline-offset: 3px;
}

.primary-download-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.btn-icon {
  flex-shrink: 0;
}

.hero-notice {
  margin-top: 16px;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--app-color-warning);
}

.notice-action {
  border: none;
  background: transparent;
  padding: 2px 4px;
  font-size: 13px;
  font-weight: 500;
  color: var(--app-color-primary);
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.hero-divider {
  width: 100%;
  height: 1px;
  margin: 40px 0 18px;
  background-color: var(--app-color-border);
}

.hero-meta-bar {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 20px;
}

.file-spec {
  min-width: 0;
  text-align: left;
}

.file-name {
  display: block;
  font-size: 13px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: var(--app-color-text-sub);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-name--muted {
  font-family: inherit;
  opacity: 0.72;
}

.meta-controls {
  display: inline-flex;
  align-items: center;
  gap: 16px;
  flex-shrink: 0;
}

.mirror-control {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  user-select: none;
}

.mirror-text {
  font-size: 13px;
  color: var(--app-color-text-sub);
}

.meta-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  font-size: 13px;
  color: var(--app-color-text-sub);
  text-decoration: none;
  transition: color 0.15s ease;
}

.meta-link:hover {
  color: var(--app-color-text);
  background-color: transparent;
}

.meta-refresh {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--app-color-border);
  border-radius: 7px;
  background-color: transparent;
  color: var(--app-color-text-sub);
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
}

.meta-refresh:hover:not(:disabled) {
  color: var(--app-color-text);
  border-color: var(--app-color-text-sub);
}

.meta-refresh:active:not(:disabled) {
  transform: scale(0.95);
}

.meta-refresh:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.is-spinning {
  animation: spin 0.9s linear infinite;
}

@keyframes hero-enter {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 640px) {
  .download-stage {
    padding: 32px 16px;
    min-height: calc(100vh - 160px);
  }

  .primary-download-btn {
    width: 100%;
  }

  .hero-meta-bar {
    flex-direction: column;
    align-items: center;
    text-align: center;
  }

  .file-spec {
    text-align: center;
    max-width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .download-hero,
  .is-spinning {
    animation: none;
  }

  .primary-download-btn,
  .meta-link,
  .meta-refresh {
    transition: none;
  }
}
</style>
