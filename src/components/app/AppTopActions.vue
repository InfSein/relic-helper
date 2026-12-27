<script setup lang="ts">
import {
  DarkModeTwotone,
  DevicesOutlined,
  ImportExportOutlined,
  LightModeTwotone,
  UpdateOutlined,
} from '@vicons/material'
import GithubIcon from '@/assets/icons/external/github.svg'
import AccountView from '@/components/cloud/AccountView.vue'
import type { LoginModalTab } from '@/components/cloud/LoginModal.vue'
import { useClientUpdater } from '@/composables/useClientUpdater'
import { useIsMobile } from '@/composables/useIsMobile'
import AppInfo from '@/constants/app-info'

interface Props {
  theme: 'light' | 'dark'
}

interface Emits {
  switchTheme: []
  openImportExport: []
  openLogin: [tab: LoginModalTab]
  openCloudSync: []
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const router = useRouter()
const { isMobile } = useIsMobile()
const { isClient, isBusyUpdating, checkUpdateWithFeedback } = useClientUpdater()

function handleOpenGithub() {
  window.open(AppInfo.repoUrl, '_blank', 'noopener,noreferrer')
}

async function handleClientOrUpdateClick() {
  if (!isClient.value) {
    void router.push('/download')
    return
  }
  await checkUpdateWithFeedback()
}
</script>

<template>
  <div class="app-top-actions">
    <!-- 工具操作胶囊组（参照 hqhelper 右上角胶囊风格） -->
    <n-button-group size="small">
      <!-- 切换主题 -->
      <n-tooltip trigger="hover">
        <template #trigger>
          <n-button
            round
            strong
            secondary
            size="small"
            class="top-action-btn__edge-left"
            :aria-label="props.theme === 'light' ? '切换深色模式' : '切换浅色模式'"
            @click="emit('switchTheme')"
          >
            <template #icon>
              <n-icon :size="16">
                <LightModeTwotone v-if="props.theme === 'light'" />
                <DarkModeTwotone v-else />
              </n-icon>
            </template>
          </n-button>
        </template>
        {{ props.theme === 'light' ? '切换深色模式' : '切换浅色模式' }}
      </n-tooltip>

      <!-- 导入/导出进度 -->
      <n-tooltip trigger="hover">
        <template #trigger>
          <n-button
            strong
            secondary
            size="small"
            class="top-action-btn"
            aria-label="导入/导出进度"
            @click="emit('openImportExport')"
          >
            <template #icon>
              <n-icon :size="16">
                <ImportExportOutlined />
              </n-icon>
            </template>
          </n-button>
        </template>
        导入/导出进度
      </n-tooltip>

      <!-- 网页端：客户端下载；客户端内：检查更新 -->
      <n-tooltip trigger="hover">
        <template #trigger>
          <n-button
            strong
            secondary
            size="small"
            class="top-action-btn"
            :loading="isClient && isBusyUpdating"
            :aria-label="isClient ? '检查更新' : '客户端下载'"
            @click="handleClientOrUpdateClick"
          >
            <template #icon>
              <n-icon :size="16">
                <UpdateOutlined v-if="isClient" />
                <DevicesOutlined v-else />
              </n-icon>
            </template>
          </n-button>
        </template>
        {{ isClient ? '检查更新' : '客户端下载' }}
      </n-tooltip>

      <!-- GitHub -->
      <n-tooltip trigger="hover">
        <template #trigger>
          <n-button
            round
            strong
            secondary
            size="small"
            class="top-action-btn__edge-right"
            aria-label="GitHub 仓库"
            @click="handleOpenGithub"
          >
            <template #icon>
              <n-icon :size="16">
                <GithubIcon />
              </n-icon>
            </template>
          </n-button>
        </template>
        GitHub 仓库
      </n-tooltip>
    </n-button-group>

    <!-- 桌面端账号胶囊入口 -->
    <AccountView
      v-if="!isMobile"
      capsule
      @open-login="emit('openLogin', $event)"
      @open-cloud-sync="emit('openCloudSync')"
    />
  </div>
</template>

<style scoped>
.app-top-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  --app-region: no-drag;
  -webkit-app-region: no-drag;
}

.top-action-btn {
  width: 32px;
  height: 28px;
  padding: 0 !important;
  border-left: 1px solid var(--app-color-background-embedded) !important;
}

.top-action-btn__edge-left {
  height: 28px;
  padding: 0 6px 0 8px !important;
}

.top-action-btn__edge-right {
  height: 28px;
  padding: 0 8px 0 6px !important;
  border-left: 1px solid var(--app-color-background-embedded) !important;
}

:deep(.n-button.top-action-btn:hover),
:deep(.n-button.top-action-btn:focus),
:deep(.n-button.top-action-btn__edge-left:hover),
:deep(.n-button.top-action-btn__edge-left:focus),
:deep(.n-button.top-action-btn__edge-right:hover),
:deep(.n-button.top-action-btn__edge-right:focus) {
  z-index: 2;
}
</style>
