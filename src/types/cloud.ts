import { assignDefaults } from '@/tools'

export interface CloudConfigModel {
  /** NBB 云账户预设头像 ID */
  nbb_account_avatar: number
  /** NBB 云账户自定义头像外链（兼容已有 VIP 头像） */
  nbb_account_avatar_vip: string
  /** NBB 云账户 UID */
  nbb_account_uid: number
  /** NBB 云账户称号 */
  nbb_account_title: string
  /** NBB 云账户昵称 */
  nbb_account_nickname: string
  /** NBB 云账户登录名 */
  nbb_account_loginname: string
  /** NBB 云账户邮箱 */
  nbb_account_email: string
  /** NBB 云账户密钥 */
  nbb_account_token: string
  /** NBB 云账户-国家 */
  nbb_account_country: string
  /** NBB 云账户-大区 */
  nbb_account_datacenter: string
  /** NBB 云账户-服务器 */
  nbb_account_world: string
  /** 上次刷新用户信息的时间戳 */
  nbb_userinfo_last_update: number
}

const defaultCloudConfig: CloudConfigModel = {
  nbb_account_avatar: 0,
  nbb_account_avatar_vip: '',
  nbb_account_uid: 0,
  nbb_account_title: '',
  nbb_account_nickname: '',
  nbb_account_loginname: '',
  nbb_account_email: '',
  nbb_account_token: '',
  nbb_account_country: '',
  nbb_account_datacenter: '',
  nbb_account_world: '',
  nbb_userinfo_last_update: 0,
}

/**
 * 修正云账户配置，补全缺失的默认字段以兼容旧版缓存
 */
export const fixCloudConfig = (config?: Partial<CloudConfigModel>) => {
  if (!config) {
    config = {} as Partial<CloudConfigModel>
  }
  return assignDefaults(defaultCloudConfig, config) as CloudConfigModel
}
