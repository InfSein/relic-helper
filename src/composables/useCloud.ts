import { computed } from 'vue'
import { useStore } from '@/stores'
import { getImgCdnUrl } from '@/tools/item'
import { deepCopy } from '@/tools'
import { useNbbCloud } from './useNbbCloud'

/** 避免短时间内重复触发自动刷新用户信息的冷却时间（毫秒） */
const AUTO_REFRESH_INTERVAL_MS = 5000

const useCloud = () => {
  const store = useStore()
  const { updateUserInfo, resolveUserInfo } = useNbbCloud()

  const avatarUrl = computed(() => {
    if (store.cloudConfig.nbb_account_avatar_vip) {
      return store.cloudConfig.nbb_account_avatar_vip
    }
    if (store.cloudConfig.nbb_account_avatar) {
      return getImgCdnUrl(store.cloudConfig.nbb_account_avatar)
    }
    return `${import.meta.env.BASE_URL}image/game-job/companion/none.png`
  })

  const userId = computed(() => store.cloudConfig.nbb_account_uid)

  const userNickName = computed(() => {
    return store.cloudConfig.nbb_account_nickname || '未登录'
  })

  const userLoggedIn = computed(() => !!store.cloudConfig.nbb_account_token)

  const userTitle = computed(() => {
    if (!userLoggedIn.value) return '-'
    return store.cloudConfig.nbb_account_title || '-'
  })

  /** 若当前已登录且超过冷却间隔，静默刷新一次云账户基础信息 */
  const refreshUserInfoIfNeeded = async () => {
    if (!store.cloudConfig.nbb_account_token) return
    const nextUpdateTime = store.cloudConfig.nbb_userinfo_last_update + AUTO_REFRESH_INTERVAL_MS
    if (Date.now() < nextUpdateTime) return

    const response = await updateUserInfo()
    if (response.errno || !response.data) {
      console.warn('[NBB.Cloud] 自动刷新用户信息失败:\n', response)
      return
    }
    const newCloudConfig = resolveUserInfo(response.data, deepCopy(store.cloudConfig))
    if (JSON.stringify(newCloudConfig) !== JSON.stringify(store.cloudConfig)) {
      store.setCloudConfig(newCloudConfig)
    }
  }

  return {
    avatarUrl,
    userId,
    userNickName,
    userLoggedIn,
    userTitle,
    refreshUserInfoIfNeeded,
  }
}

export default useCloud
