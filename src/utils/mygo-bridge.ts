export interface ClientInfo {
  platform: string
  arch: string
  version: string
  updaterEnabled: boolean
}

export type ClientUpdateStatus =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'ready'
  | 'error'

export interface ClientUpdateState {
  status: ClientUpdateStatus
  currentVersion: string
  targetVersion?: string
  notes?: string
  progress?: number
  error?: string
}

export type CheckUpdateResultStatus =
  | 'up-to-date'
  | 'updating'
  | 'ready'
  | 'disabled'
  | 'error'

export interface CheckUpdateResult {
  status: CheckUpdateResultStatus
  currentVersion: string
  targetVersion?: string
  message: string
}

interface MyGoRuntimeGlobal {
  call: <T = unknown>(method: string, ...args: unknown[]) => Promise<T>
  on: <T = unknown>(event: string, listener: (payload: T) => void) => () => void
  platform?: string
  version?: string
}

declare global {
  interface Window {
    mygo?: MyGoRuntimeGlobal
  }
}

/**
 * 判断当前页面是否运行在 MyGo 客户端容器内。
 */
export function isMyGoClient(): boolean {
  return typeof window !== 'undefined' && typeof window.mygo?.call === 'function'
}

export async function getClientInfo(): Promise<ClientInfo | null> {
  if (!isMyGoClient()) return null
  try {
    return await window.mygo!.call<ClientInfo>('ClientBridge.GetInfo')
  } catch (err) {
    console.warn('[mygo-bridge] 获取客户端信息失败:', err)
    return null
  }
}

export async function getClientUpdateState(): Promise<ClientUpdateState | null> {
  if (!isMyGoClient()) return null
  try {
    return await window.mygo!.call<ClientUpdateState>('ClientBridge.GetUpdateState')
  } catch (err) {
    console.warn('[mygo-bridge] 获取更新状态失败:', err)
    return null
  }
}

export async function triggerClientUpdateCheck(): Promise<CheckUpdateResult | null> {
  if (!isMyGoClient()) return null
  return await window.mygo!.call<CheckUpdateResult>('ClientBridge.CheckUpdate')
}

export async function relaunchClient(): Promise<void> {
  if (!isMyGoClient()) return
  await window.mygo!.call<void>('ClientBridge.Relaunch')
}

/**
 * 同步应用深浅色主题到 Windows 隐藏标题栏原生窗口按钮。
 */
export async function setClientTitleBarTheme(isDark: boolean): Promise<void> {
  if (!isMyGoClient()) return
  try {
    await window.mygo!.call<void>('ClientBridge.SetTitleBarTheme', isDark)
  } catch (err) {
    console.warn('[mygo-bridge] 同步标题栏主题失败:', err)
  }
}

export function onClientUpdateState(
  listener: (state: ClientUpdateState) => void,
): () => void {
  if (!isMyGoClient() || typeof window.mygo?.on !== 'function') {
    return () => {}
  }
  return window.mygo.on<ClientUpdateState>('client-update-state', listener)
}
