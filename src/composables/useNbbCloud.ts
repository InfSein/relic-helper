import AppInfo from '@/constants/app-info'
import { useStore } from '@/stores'
import { deepCopy } from '@/tools'
import { fixCloudConfig, type CloudConfigModel } from '@/types/cloud'
import type {
  NbbResponse,
  RelicCloudList,
  ResdataGetList,
  ResdataRegisterAndLogin,
  ResdataSetList,
} from '@/types/api/nbb-cloud'
import { md5 } from '@/utils/md5'

const NBB_CLOUD_BASE_URL = 'https://cloud.nbb.ffxiv.cn'

export const useNbbCloud = () => {
  const store = useStore()

  /** 向 NBB Cloud 发起 POST 请求 */
  const doNbbPost = async <T = any>(
    url: string,
    data: Record<string, any>,
    ignoreToken = false,
  ): Promise<NbbResponse<T>> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    if (!ignoreToken && store.cloudConfig.nbb_account_token) {
      headers.authorization = store.cloudConfig.nbb_account_token
    }

    try {
      const res = await fetch(`${NBB_CLOUD_BASE_URL}${url}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(data),
      })
      if (res.status >= 400) {
        const error = new Error(res.statusText || `HTTP ${res.status}`)
        throw error
      }
      const response = (await res.json()) as NbbResponse<T>
      console.log(`[NBB.Cloud] Post to ${url} succeed.\n`, response)
      return response
    } catch (error: any) {
      console.error(`[NBB.Cloud] Post to ${url} occurred an error.\n`, error)
      return {
        errno: 1,
        errmsg: error?.message || '网络请求失败',
        data: null as any,
      }
    }
  }

  /** 向邮箱发送注册验证码 */
  const sendVerify = async (email: string) => {
    return doNbbPost('/user/pycode', { email }, true)
  }

  /** 向邮箱发送重置密码验证码 */
  const sendVerifyForResetPassword = async (email: string) => {
    return doNbbPost('/user/pwdcode', { email }, true)
  }

  /**
   * 注册 NBB Cloud 账号
   */
  const register = async (
    email: string,
    nickname: string,
    loginname: string,
    password: string,
    code: string,
    avatar?: number,
  ) => {
    const encryptedPassword = md5(password)
    return doNbbPost<ResdataRegisterAndLogin>(
      '/user/reg',
      {
        email,
        nickname,
        loginname,
        password: encryptedPassword,
        code,
        avatar,
        channel: 'relic-helper',
      },
      true,
    )
  }

  /** 使用登录名或邮箱登录 */
  const login = async (name: string, password: string) => {
    const encryptedPassword = md5(password)
    return doNbbPost<ResdataRegisterAndLogin>(
      '/user/login',
      { name, password: encryptedPassword },
      true,
    )
  }

  /** 刷新当前登录账号信息 */
  const updateUserInfo = async () => {
    return doNbbPost<ResdataRegisterAndLogin>('/user/usrinfo', {})
  }

  /** 将登录/注册/刷新返回的用户数据合并为本地云账户配置 */
  const resolveUserInfo = (
    data: ResdataRegisterAndLogin,
    oldConfig?: CloudConfigModel,
  ) => {
    const newCloudConfig = fixCloudConfig(deepCopy(oldConfig))
    newCloudConfig.nbb_account_avatar = Number(data.avatar || '') || 0
    newCloudConfig.nbb_account_avatar_vip = data.vipAvatar || oldConfig?.nbb_account_avatar_vip || ''
    newCloudConfig.nbb_account_uid = data.uid
    newCloudConfig.nbb_account_title = data.title || ''
    newCloudConfig.nbb_account_nickname = data.nickname
    newCloudConfig.nbb_account_loginname = data.loginname
    newCloudConfig.nbb_account_email = data.email
    newCloudConfig.nbb_account_token = data.token
    newCloudConfig.nbb_account_country = data.country
    newCloudConfig.nbb_account_datacenter = data.datacenter
    newCloudConfig.nbb_account_world = data.world
    newCloudConfig.nbb_userinfo_last_update = Date.now()
    return newCloudConfig
  }

  /** 通过邮箱验证码重置密码 */
  const resetPassword = async (email: string, password: string, code: string) => {
    const encryptedPassword = md5(password)
    return doNbbPost(
      '/user/pwdchange',
      { email, password: encryptedPassword, code },
      true,
    )
  }

  /** 修改昵称与称号 */
  const resetNickNameAndTitle = async (nickname: string, title: string) => {
    return doNbbPost('/user/upnickname', { nickname, title })
  }

  /** 修改预设头像 */
  const resetAvatar = async (avatar: number) => {
    return doNbbPost('/user/upavatar', { avatar })
  }

  const generateListTitle = () => {
    return `list-${AppInfo.version}-${Date.now()}`
  }

  const resolveListTitle = (title: string) => {
    const parts = (title || '').split('-')
    const uploadVersion = parts[1] || ''
    const uploadTime = Number(parts[2]) || 0
    return {
      uploadVersion,
      uploadTime,
    }
  }

  /** 获取单个类型的云端队列列表 */
  const getList = async (type: RelicCloudList) => {
    return doNbbPost<ResdataGetList[]>('/cloud/synclist', { type })
  }

  /** 批量获取指定类型的云端队列内容 */
  const getListBatch = async (types: RelicCloudList[]) => {
    return doNbbPost<Record<number, ResdataGetList>>('/cloud/batchsynclist', {
      types: types.join(','),
      recordType: '<number,any>',
    })
  }

  /** 新增云端队列记录 */
  const addList = async (type: RelicCloudList, content: string) => {
    const desc = generateListTitle()
    return doNbbPost<ResdataSetList>('/cloud/addlist', { type, desc, content })
  }

  /** 更新已有云端队列记录 */
  const editList = async (id: number, content: string) => {
    const desc = generateListTitle()
    return doNbbPost<ResdataSetList>('/cloud/uplist', { id, desc, content })
  }

  return {
    sendVerify,
    sendVerifyForResetPassword,
    register,
    login,
    updateUserInfo,
    resolveUserInfo,
    resetPassword,
    resetNickNameAndTitle,
    resetAvatar,
    getList,
    getListBatch,
    addList,
    editList,
    resolveListTitle,
  }
}
