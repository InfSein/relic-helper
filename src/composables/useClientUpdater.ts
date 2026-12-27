import { computed, readonly, shallowRef } from 'vue'
import type { MessageApi } from 'naive-ui'
import {
  getClientInfo,
  getClientUpdateState,
  isMyGoClient,
  onClientUpdateState,
  relaunchClient,
  triggerClientUpdateCheck,
  type CheckUpdateResult,
  type ClientInfo,
  type ClientUpdateState,
} from '@/utils/mygo-bridge'

// 模块级单例状态，保证顶栏胶囊、侧边栏菜单与右下角轻提示共享同一份更新状态
const isClient = shallowRef(isMyGoClient())
const clientInfo = shallowRef<ClientInfo | null>(null)
const updateState = shallowRef<ClientUpdateState | null>(null)
const dismissed = shallowRef(false)
const actionLoading = shallowRef(false)
const manualChecking = shallowRef(false)

let initialized = false
let messageApi: MessageApi | null = null

/**
 * 由位于 <n-message-provider> 内部的组件注册全局消息实例，
 * 避免 App.vue 顶层 setup 调用 useMessage() 导致上下文缺失。
 */
export function registerClientMessageApi(api: MessageApi) {
  messageApi = api
}

function applyState(next: ClientUpdateState | null) {
  if (!next) return
  const prevVersion = updateState.value?.targetVersion
  updateState.value = next
  if (next.targetVersion && next.targetVersion !== prevVersion) {
    dismissed.value = false
  }
}

function ensureInitialized() {
  if (initialized || !isClient.value) return
  initialized = true

  onClientUpdateState((state) => {
    applyState(state)
  })

  void Promise.all([getClientInfo(), getClientUpdateState()]).then(([info, state]) => {
    clientInfo.value = info
    applyState(state)
  })
}

const isUpdateReady = computed(() => {
  return !dismissed.value && updateState.value?.status === 'ready'
})

const isBusyUpdating = computed(() => {
  const status = updateState.value?.status
  return manualChecking.value || status === 'checking' || status === 'downloading'
})

async function relaunch() {
  if (actionLoading.value) return
  actionLoading.value = true
  try {
    await relaunchClient()
  } catch (err) {
    console.error('[client-updater] 重启应用失败:', err)
    actionLoading.value = false
  }
}

async function checkUpdate(): Promise<CheckUpdateResult | null> {
  if (!isClient.value || manualChecking.value) return null
  manualChecking.value = true
  try {
    const result = await triggerClientUpdateCheck()
    if (result?.status === 'ready') {
      dismissed.value = false
    }
    return result
  } catch (err) {
    console.error('[client-updater] 手动检查更新失败:', err)
    return {
      status: 'error',
      currentVersion: clientInfo.value?.version ?? '',
      message: '检查更新失败，请稍后重试',
    }
  } finally {
    manualChecking.value = false
  }
}

/**
 * 触发手动检查更新并向用户给出对应状态轻提示。
 */
async function checkUpdateWithFeedback(): Promise<void> {
  const result = await checkUpdate()
  if (!result || !messageApi) return

  switch (result.status) {
    case 'up-to-date':
      messageApi.success(result.message)
      break
    case 'updating':
    case 'ready':
      messageApi.info(result.message)
      break
    case 'disabled':
      messageApi.warning(result.message)
      break
    case 'error':
      messageApi.error(result.message)
      break
  }
}

function dismiss() {
  dismissed.value = true
}

/**
 * 客户端自动更新状态与操作 Composable（全局单例）。
 */
export function useClientUpdater() {
  ensureInitialized()

  return {
    isClient: readonly(isClient),
    clientInfo: readonly(clientInfo),
    updateState: readonly(updateState),
    isUpdateReady,
    isBusyUpdating,
    actionLoading: readonly(actionLoading),
    relaunch,
    checkUpdate,
    checkUpdateWithFeedback,
    dismiss,
  }
}
