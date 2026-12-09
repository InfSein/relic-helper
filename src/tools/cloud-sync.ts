import { deepCopy } from '@/tools'
import { fixAppConfig, type AppConfig } from '@/types/config'
import { fixUserData, type UserData } from '@/types/user-data'
import type { RelicCloudSyncPayload } from '@/types/api/nbb-cloud'

export const CLOUD_SYNC_PAYLOAD_VERSION = 1

export type ParseCloudPayloadResult =
  | { ok: true; payload: RelicCloudSyncPayload | null }
  | { ok: false; error: string }

const isPlainObject = (val: unknown): val is Record<string, any> => {
  return !!val && typeof val === 'object' && !Array.isArray(val)
}

/**
 * 解析云端队列（type = 19）返回的 JSON 内容
 * 空内容视为尚未上传，返回 null；格式损坏时返回解析失败避免误覆盖云端数据
 */
export const parseCloudSyncPayload = (content: string): ParseCloudPayloadResult => {
  if (!content || !content.trim()) {
    return { ok: true, payload: null }
  }

  try {
    const parsed = JSON.parse(content)
    if (!isPlainObject(parsed)) {
      return { ok: false, error: '云端数据格式不正确' }
    }
    if (!isPlainObject(parsed.appConfig) && !isPlainObject(parsed.userData)) {
      return { ok: false, error: '云端数据缺少有效内容' }
    }

    return {
      ok: true,
      payload: {
        version: typeof parsed.version === 'number' ? parsed.version : CLOUD_SYNC_PAYLOAD_VERSION,
        appConfig: fixAppConfig(deepCopy(isPlainObject(parsed.appConfig) ? parsed.appConfig as AppConfig : undefined)),
        userData: fixUserData(deepCopy(isPlainObject(parsed.userData) ? parsed.userData as UserData : undefined)),
      },
    }
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || '解析云端数据失败',
    }
  }
}

/**
 * 构建待上传的整体云端载荷（包含页面偏好设置与肝武进度）
 */
export const buildCloudSyncPayload = (current: {
  appConfig: AppConfig
  userData: UserData
}): RelicCloudSyncPayload => {
  return {
    version: CLOUD_SYNC_PAYLOAD_VERSION,
    appConfig: fixAppConfig(deepCopy(current.appConfig)),
    userData: fixUserData(deepCopy(current.userData)),
  }
}

/**
 * 将云端载荷应用到本地配置，返回变更后的结果与差异标记
 */
export const applyCloudSyncPayload = (
  payload: RelicCloudSyncPayload,
  current: {
    appConfig: AppConfig
    userData: UserData
  },
) => {
  const oldAppConfig = fixAppConfig(deepCopy(current.appConfig))
  const oldUserData = fixUserData(deepCopy(current.userData))

  const nextAppConfig = fixAppConfig(deepCopy(payload.appConfig))
  const nextUserData = fixUserData(deepCopy(payload.userData))

  const appConfigChanged = JSON.stringify(oldAppConfig) !== JSON.stringify(nextAppConfig)
  const userDataChanged = JSON.stringify(oldUserData) !== JSON.stringify(nextUserData)

  return {
    appConfig: nextAppConfig,
    userData: nextUserData,
    appConfigChanged,
    userDataChanged,
    changed: appConfigChanged || userDataChanged,
  }
}

/**
 * 计算按中文 2 字符、英文 1 字符折算后的显示长度（与 NBB Cloud 昵称/称号限制一致）
 */
export const calcDisplayLength = (str: string): number => {
  return str.replace(/[\u4e00-\u9fa5]/g, 'aa').length
}
