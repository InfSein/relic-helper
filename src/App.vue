<script setup lang="ts">
import { darkTheme, lightTheme, type GlobalThemeOverrides } from 'naive-ui'
import { MenuOutlined } from '@vicons/material'
import { RouterView } from 'vue-router'
import Dialog from './components/ui/Dialog.vue'
import ProgressImportExportModal from '@/components/ProgressImportExportModal.vue'
import AccountView from '@/components/cloud/AccountView.vue'
import LoginModal, { type LoginModalTab } from '@/components/cloud/LoginModal.vue'
import CloudSyncModal from '@/components/cloud/CloudSyncModal.vue'
import ClientUpdateToast from '@/components/client/ClientUpdateToast.vue'
import AppTopActions from '@/components/app/AppTopActions.vue'
import AppLogo from '@/assets/icons/app-logo.png'
import useAppMenu from '@/composables/useAppMenu'
import useCloud from '@/composables/useCloud'
import { useIsMobile } from '@/composables/useIsMobile'
import AppInfo from '@/constants/app-info'
import { useStore } from '@/stores'
import { sleep } from './tools'
import { registerDialogProvider } from '@/utils/dialog'
import { isMyGoClient, setClientTitleBarTheme } from '@/utils/mygo-bridge'
import EorzeaTime from './utils/eorzea-time'

const { menuData, appMenuOptions } = useAppMenu()
const { refreshUserInfoIfNeeded } = useCloud()
const store = useStore()
const isClient = isMyGoClient()

const dialogRef = ref<InstanceType<typeof Dialog> | null>(null)
const showImportExportModal = ref(false)
const showLoginModal = ref(false)
const loginModalTab = ref<LoginModalTab>('login')
const showCloudSyncModal = ref(false)

const handleOpenLoginModal = (tab: LoginModalTab) => {
  drawerOpen.value = false
  loginModalTab.value = tab
  showLoginModal.value = true
}
const handleOpenCloudSyncModal = () => {
  drawerOpen.value = false
  showCloudSyncModal.value = true
}

onMounted(async () => {
  // 注册对话框
  if (dialogRef.value) {
    registerDialogProvider(dialogRef.value)
  } else {
    console.warn('dialogRef is not set, dialog provider will not be registered.')
  }
  // 已登录时静默刷新 NBB Cloud 账号信息
  refreshUserInfoIfNeeded()
  await sleep(500)
})

const theme = computed<'light' | 'dark'>(() => store.appConfig.theme === 'dark' ? 'dark' : 'light')
const naiveUiTheme = computed(() => theme.value === 'light' ? lightTheme : darkTheme)
// 覆盖 Naive UI 默认字体栈，使全局正文及组件优先使用 Google Sans 渲染英文与数字
const naiveUiThemeOverrides: GlobalThemeOverrides = {
  common: {
    fontFamily:
      "'Google Sans', 'FFXIV', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 微软雅黑, Arial, Helvetica, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol'",
  },
}
const switchTheme = () => {
  store.appConfig.theme = theme.value === 'light' ? 'dark' : 'light'
  store.updateAppConfig()
}

const currentET = ref<EorzeaTime>(new EorzeaTime())
setInterval(() => {
  currentET.value = new EorzeaTime()
}, 200)
provide('currentET', currentET)

const appClasses = computed(() => {
  return [
    theme.value === 'dark' ? 'theme-dark' : 'theme-light',
    isClient ? 'env-client' : 'env-web',
  ].join(' ')
})

// 同步主题类名到根元素，并在 Windows 客户端内同步隐藏标题栏原生控制按钮明暗色
watch(
  theme,
  (val) => {
    const root = document.documentElement
    root.classList.toggle('theme-dark', val === 'dark')
    root.classList.toggle('theme-light', val === 'light')
    if (isClient) {
      void setClientTitleBarTheme(val === 'dark')
    }
  },
  { immediate: true },
)

// #region 移动端适配（方案 B：汉堡 + 抽屉）
// 桌面端（≥768px）isMobile 为 false，以下逻辑全部不生效，UI 零改动
const { isMobile } = useIsMobile()
const drawerOpen = ref(false)

// 路由切换后自动关闭抽屉
const route = useRoute()
watch(() => route.path, () => {
  if (isMobile.value) {
    drawerOpen.value = false
  }
})

// 进入移动端时展开菜单，确保抽屉内显示完整标签
watch(isMobile, (mobile) => {
  if (mobile) {
    menuData.menuCollapsed = false
  }
})
// #endregion
</script>

<template>
  <n-config-provider
    :theme="naiveUiTheme"
    :theme-overrides="naiveUiThemeOverrides"
  >
    <n-global-style />
    <n-dialog-provider>
      <n-message-provider placement="top">
        <n-layout position="absolute" :class="appClasses">
          <n-layout-header bordered class="app-layout-header">
            <div class="app-header-inner">
              <div class="app-brand">
                <n-button
                  v-if="isMobile"
                  quaternary
                  class="mobile-menu-btn"
                  @click="drawerOpen = true"
                >
                  <n-icon :size="22"><MenuOutlined /></n-icon>
                </n-button>
                <img width="28" height="28" :src="AppLogo" alt="肝武Helper" class="brand-logo" />
                <div class="brand-text">
                  <span class="brand-name">{{ AppInfo.name }}</span>
                  <span class="brand-version">v{{ AppInfo.version }}</span>
                </div>
              </div>

              <!-- 网页端：胶囊按钮位于顶栏右侧垂直居中；客户端由下方浮层置于系统按钮正下方 -->
              <div v-if="!isClient" class="header-actions-inline">
                <AppTopActions
                  :theme="theme"
                  @switch-theme="switchTheme"
                  @open-import-export="showImportExportModal = true"
                  @open-login="handleOpenLoginModal"
                  @open-cloud-sync="handleOpenCloudSyncModal"
                />
              </div>
            </div>
          </n-layout-header>

          <!-- Windows 客户端：仿 hqhelper 模式，右上角 0~35px 为系统原生控制按钮，下方 36px 悬浮胶囊按钮组 -->
          <div v-if="isClient" class="client-top-actions-wrapper">
            <AppTopActions
              :theme="theme"
              @switch-theme="switchTheme"
              @open-import-export="showImportExportModal = true"
              @open-login="handleOpenLoginModal"
              @open-cloud-sync="handleOpenCloudSyncModal"
            />
          </div>

          <n-layout has-sider position="absolute" class="app-body-layout">
            <n-layout-sider
              v-if="!isMobile"
              bordered
              :width="300"
              content-class="p-6"
              :native-scrollbar="false"
              collapse-mode="width"
              :collapsed-width="112"
              show-trigger="arrow-circle"
              v-model:collapsed="menuData.menuCollapsed"
            >
              <n-menu
                v-model:value="menuData.currMenu"
                :collapsed-width="64"
                :collapsed-icon-size="22"
                :options="appMenuOptions"
              />
            </n-layout-sider>
            <n-layout
              :native-scrollbar="false"
              :scrollbar-props="{ containerClass: 'app-main-scroll-container' }"
              :content-class="isMobile ? 'p-4' : 'p-8'"
            >
              <router-view />
            </n-layout>
          </n-layout>
          <n-layout-footer bordered position="absolute" class="h-14">
            <div class="h-full px-6 flex flex-col items-center justify-center">
              <n-text depth="3" class="text-sm">
                &copy; InfSein, 2026. All rights reserved.
                <template v-if="!isMobile">
                  LAST UPDATE: {{ AppInfo.lastUpdate.date }} (Patch {{ AppInfo.lastUpdate.patch }})
                </template>
              </n-text>
              <n-text depth="3" class="text-xs footer-notice">
                Content contributed by third parties remains the property of their respective owners.
                FINAL FANTASY XIV-related materials, including but not limited to icons and images, are the property of SQUARE ENIX CO., LTD.
              </n-text>
            </div>
          </n-layout-footer>

          <!-- 移动端抽屉菜单（方案 B） -->
          <n-drawer v-if="isMobile" v-model:show="drawerOpen" :width="280" placement="left">
            <n-drawer-content title="导航" closable>
              <AccountView
                mobile-card
                @open-login="handleOpenLoginModal"
                @open-cloud-sync="handleOpenCloudSyncModal"
              />
              <n-divider style="margin: 12px 0 8px;" />
              <n-menu
                v-model:value="menuData.currMenu"
                :options="appMenuOptions"
              />
            </n-drawer-content>
          </n-drawer>

          <Dialog ref="dialogRef" />
          <ProgressImportExportModal v-model:show="showImportExportModal" />
          <LoginModal v-model:show="showLoginModal" :default-tab="loginModalTab" />
          <CloudSyncModal v-model:show="showCloudSyncModal" />
          <ClientUpdateToast />
        </n-layout>
      </n-message-provider>
    </n-dialog-provider>
  </n-config-provider>
</template>

<style scoped>
.app-layout-header {
  height: 56px;
}

.app-body-layout {
  top: 56px !important;
  bottom: 56px !important;
}

.app-header-inner {
  height: 100%;
  padding: 0 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.app-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  user-select: none;
}

.mobile-menu-btn {
  margin-right: 4px;
}

.brand-logo {
  flex-shrink: 0;
}

.brand-text {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.brand-name {
  font-size: 18px;
  line-height: 1.2;
}

.brand-version {
  font-size: 12px;
  color: var(--app-color-text-sub);
}

.header-actions-inline {
  display: flex;
  align-items: center;
}

/* Windows 客户端：自定义隐藏标题栏，对齐 hqhelper 69px 顶栏 + 右上角 36px 胶囊布局 */
.env-client .app-layout-header {
  height: 69px;
  --app-region: drag;
  -webkit-app-region: drag;
}

.env-client .app-body-layout {
  top: 69px !important;
}

.env-client .app-header-inner {
  padding: 0 20px;
}

.env-client .mobile-menu-btn {
  --app-region: no-drag;
  -webkit-app-region: no-drag;
}

.client-top-actions-wrapper {
  position: absolute;
  top: 36px;
  right: 20px;
  z-index: 2000;
  display: flex;
  align-items: center;
  --app-region: no-drag;
  -webkit-app-region: no-drag;
}

:deep(.n-menu-item-group-title) {
  padding-left: 16px !important;
}
</style>
