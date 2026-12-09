import type { AppConfig } from '@/types/config'
import type { UserData } from '@/types/user-data'

/**
 * NBB Cloud 队列类型枚举
 * 本项目固定使用队列 type = 19
 */
export enum RelicCloudList {
  RelicHelper = 19,
}

/** 队列 type = 19 中存储的云端同步总载荷结构（包含页面偏好设置与肝武进度） */
export interface RelicCloudSyncPayload {
  version: number
  appConfig: AppConfig
  userData: UserData
}

export interface NbbResponse<T = any> {
  /** 状态码：0 成功，非 0 失败 */
  errno: number
  /** 成功时为 `success`，否则为失败信息 */
  errmsg: string
  /** 返回数据 */
  data: T
}

export interface ResdataRegisterAndLogin {
  uid: number
  nickname: string
  loginname: string
  email: string
  token: string
  country: string
  datacenter: string
  world: string
  avatar: string
  vipAvatar?: string
  title?: string | null
}

export interface ResdataGetList {
  id: number
  type: number
  desc: string
  hash: string
  content: string
}

export interface ResdataSetList {
  id: number
  hash: string
}
