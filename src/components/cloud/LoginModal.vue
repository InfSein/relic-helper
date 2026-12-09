<script setup lang="ts">
import {
  ArrowBackRound,
  DoneOutlined,
  EditNoteOutlined,
  EditOutlined,
  ErrorOutlineOutlined,
  LockResetOutlined,
  LogInOutlined,
  PersonAddAlt1Outlined,
} from '@vicons/material'
import MyModal from '@/components/ui/MyModal.vue'
import NbbAvatarSelectorModal from './NbbAvatarSelectorModal.vue'
import { useStore } from '@/stores'
import { useNbbCloud } from '@/composables/useNbbCloud'
import { deepCopy } from '@/tools'
import { calcDisplayLength } from '@/tools/cloud-sync'
import { getImgCdnUrl } from '@/tools/item'
import type { NbbResponse, ResdataRegisterAndLogin } from '@/types/api/nbb-cloud'

export type LoginModalTab = 'login' | 'register' | 'edituser'
type LoginAction = LoginModalTab | 'resetpass'

const store = useStore()
const message = useMessage()
const {
  sendVerify,
  sendVerifyForResetPassword,
  register,
  login,
  resetPassword,
  resolveUserInfo,
  resetNickNameAndTitle,
  resetAvatar,
} = useNbbCloud()

const showModal = defineModel<boolean>('show', { required: true })

interface LoginModalProps {
  defaultTab: LoginModalTab
}
const props = defineProps<LoginModalProps>()

const loginAction = ref<LoginAction>('login')
const verifyCooldown = ref(0)
const isVerifyCooldown = ref(false)
const isSendingVerify = ref(false)
const isSubmitting = ref(false)
const showNbbAvatarSelector = ref(false)
let cooldownTimer: ReturnType<typeof setInterval> | null = null

const loginFormData = reactive({
  account: '',
  password: '',
})
const registerFormData = reactive({
  email: '',
  nickname: '',
  loginname: '',
  password: '',
  verifycode: '',
})
const resetpassFormData = reactive({
  email: '',
  password: '',
  verifycode: '',
})
const edituserFormData = reactive({
  nickname: '',
  title: '',
  avatar: 0,
})

// 追踪用户交互过的字段与提交尝试，仅在失焦或提交后显示内联错误
const touchedFields = reactive<Record<string, boolean>>({})
const attemptedActions = reactive<Record<LoginAction, boolean>>({
  login: false,
  register: false,
  resetpass: false,
  edituser: false,
})

const resetValidationState = () => {
  Object.keys(touchedFields).forEach((key) => {
    delete touchedFields[key]
  })
  attemptedActions.login = false
  attemptedActions.register = false
  attemptedActions.resetpass = false
  attemptedActions.edituser = false
}

const markTouched = (fieldKey: string) => {
  touchedFields[fieldKey] = true
}

const clearCooldownTimer = () => {
  if (cooldownTimer) {
    clearInterval(cooldownTimer)
    cooldownTimer = null
  }
}

onUnmounted(() => {
  clearCooldownTimer()
})

const onLoad = () => {
  loginAction.value = props.defaultTab
  loginFormData.password = ''
  registerFormData.password = ''
  resetpassFormData.password = ''
  edituserFormData.nickname = store.cloudConfig.nbb_account_nickname
  edituserFormData.title = store.cloudConfig.nbb_account_title
  edituserFormData.avatar = store.cloudConfig.nbb_account_avatar
  resetValidationState()
}

/** 登录与注册分段 Tab 绑定值 */
const authSegmentTab = computed<'login' | 'register'>({
  get: () => (loginAction.value === 'register' ? 'register' : 'login'),
  set: (val) => {
    loginAction.value = val
    attemptedActions[val] = false
  },
})

const switchAction = (action: LoginAction) => {
  loginAction.value = action
  attemptedActions[action] = false
}

const modalIcon = computed(() => {
  switch (loginAction.value) {
    case 'resetpass': return LockResetOutlined
    case 'register': return PersonAddAlt1Outlined
    case 'edituser': return EditNoteOutlined
    case 'login':
    default: return LogInOutlined
  }
})

const modalTitle = computed(() => {
  switch (loginAction.value) {
    case 'resetpass': return '重置密码'
    case 'register': return '注册账号'
    case 'edituser': return '编辑账号资料'
    case 'login':
    default: return '登录'
  }
})

const submitButtonText = computed(() => {
  switch (loginAction.value) {
    case 'resetpass': return '重置密码'
    case 'register': return '注册并登录'
    case 'edituser': return '保存修改'
    case 'login':
    default: return '登录'
  }
})

const verifyButtonText = computed(() =>
  isVerifyCooldown.value ? `${verifyCooldown.value}s 后重发` : '发送验证码',
)

const avatarUrl = computed(() => {
  if (
    store.cloudConfig.nbb_account_avatar_vip
    && edituserFormData.avatar === store.cloudConfig.nbb_account_avatar
  ) {
    return store.cloudConfig.nbb_account_avatar_vip
  }
  const avatarId = edituserFormData.avatar || 64384
  return getImgCdnUrl(avatarId)
})

const startCooldown = (seconds: number) => {
  clearCooldownTimer()
  verifyCooldown.value = seconds
  isVerifyCooldown.value = true

  cooldownTimer = setInterval(() => {
    verifyCooldown.value--
    if (verifyCooldown.value <= 0) {
      clearCooldownTimer()
      isVerifyCooldown.value = false
    }
  }, 1000)
}

const checkEmailFormat = (email: string) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

const checkStrLength = (str: string, maxlen: number, label: string) => {
  if (calcDisplayLength(str) > maxlen) {
    return `${label}不能超过 ${maxlen} 个字符宽度`
  }
  return ''
}

/** 计算指定字段的校验错误文本 */
const getRawFieldError = (fieldKey: string): string => {
  switch (fieldKey) {
    case 'login-account':
      return loginFormData.account.trim() ? '' : '请输入登录名或邮箱'
    case 'login-password':
      return loginFormData.password ? '' : '请输入密码'
    case 'register-email':
      if (!registerFormData.email.trim()) return '请输入邮箱地址'
      return checkEmailFormat(registerFormData.email.trim()) ? '' : '请输入正确的邮箱格式，如 you@example.com'
    case 'register-verifycode':
      return registerFormData.verifycode.trim() ? '' : '请输入邮箱收到的验证码'
    case 'register-loginname':
      return registerFormData.loginname.trim() ? '' : '请输入登录名'
    case 'register-nickname':
      if (!registerFormData.nickname.trim()) return '请输入昵称'
      return checkStrLength(registerFormData.nickname, 12, '昵称')
    case 'register-password':
      return registerFormData.password ? '' : '请设置登录密码'
    case 'resetpass-email':
      if (!resetpassFormData.email.trim()) return '请输入注册时使用的邮箱'
      return checkEmailFormat(resetpassFormData.email.trim()) ? '' : '请输入正确的邮箱格式，如 you@example.com'
    case 'resetpass-verifycode':
      return resetpassFormData.verifycode.trim() ? '' : '请输入邮箱收到的验证码'
    case 'resetpass-password':
      return resetpassFormData.password ? '' : '请输入新密码'
    case 'edituser-nickname':
      if (!edituserFormData.nickname.trim()) return '请输入昵称'
      return checkStrLength(edituserFormData.nickname, 12, '昵称')
    case 'edituser-title':
      return checkStrLength(edituserFormData.title, 20, '称号')
    default:
      return ''
  }
}

/** 仅在字段已失焦或所属表单已尝试提交时返回错误文本 */
const getFieldError = (action: LoginAction, fieldKey: string): string => {
  if (!touchedFields[fieldKey] && !attemptedActions[action]) {
    return ''
  }
  return getRawFieldError(fieldKey)
}

/** 校验整张表单并将焦点定位到首个错误字段 */
const validateActionFields = (action: LoginAction, fieldKeys: string[]): boolean => {
  attemptedActions[action] = true
  for (const key of fieldKeys) {
    const err = getRawFieldError(key)
    if (err) {
      nextTick(() => {
        document.getElementById(key)?.focus()
      })
      return false
    }
  }
  return true
}

const handleResponse = (
  response: NbbResponse,
  onSuccess = '',
  onError = '',
  showErrmsg = true,
) => {
  if (response.errno) {
    let errmsg = ''
    if (onError) errmsg += onError
    if (showErrmsg) errmsg += response.errmsg
    message.error(errmsg || '操作失败')
  } else {
    message.success(onSuccess || '操作成功')
  }
}

const handleSaveLoginInfo = (data: ResdataRegisterAndLogin) => {
  const newCloudConfig = resolveUserInfo(data, store.cloudConfig)
  store.setCloudConfig(newCloudConfig)
}

const handleSendVerify = async (email: string, fieldKey: string) => {
  markTouched(fieldKey)
  const trimmedEmail = email.trim()
  if (!trimmedEmail || !checkEmailFormat(trimmedEmail)) {
    nextTick(() => {
      document.getElementById(fieldKey)?.focus()
    })
    return
  }

  isSendingVerify.value = true
  const verifyFunc = loginAction.value === 'resetpass' ? sendVerifyForResetPassword : sendVerify
  try {
    const response = await verifyFunc(trimmedEmail)
    handleResponse(response, '验证码已发送，请查收邮箱')
    if (!response.errno) {
      startCooldown(60)
    }
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err)
    message.error(`发送失败：${errMsg}`)
    console.error('[NBB.Cloud] 发送验证码失败:\n', err)
  } finally {
    isSendingVerify.value = false
  }
}

const handleLoginSubmit = async () => {
  if (!validateActionFields('login', ['login-account', 'login-password'])) return

  const response = await login(loginFormData.account.trim(), loginFormData.password)
  handleResponse(response, '登录成功')
  if (!response.errno) {
    handleSaveLoginInfo(response.data)
    showModal.value = false
  }
}

const handleRegisterSubmit = async () => {
  const valid = validateActionFields('register', [
    'register-email',
    'register-verifycode',
    'register-loginname',
    'register-nickname',
    'register-password',
  ])
  if (!valid) return

  const response = await register(
    registerFormData.email.trim(),
    registerFormData.nickname,
    registerFormData.loginname.trim(),
    registerFormData.password,
    registerFormData.verifycode.trim(),
  )
  handleResponse(response, '注册成功')
  if (!response.errno) {
    handleSaveLoginInfo(response.data)
    showModal.value = false
  }
}

const handleResetPassSubmit = async () => {
  const valid = validateActionFields('resetpass', [
    'resetpass-email',
    'resetpass-verifycode',
    'resetpass-password',
  ])
  if (!valid) return

  const response = await resetPassword(
    resetpassFormData.email.trim(),
    resetpassFormData.password,
    resetpassFormData.verifycode.trim(),
  )
  handleResponse(response, '密码重置成功，请使用新密码登录')
  if (!response.errno) {
    loginFormData.account = resetpassFormData.email.trim()
    loginFormData.password = ''
    switchAction('login')
  }
}

const handleEditUserSubmit = async () => {
  const valid = validateActionFields('edituser', ['edituser-nickname', 'edituser-title'])
  if (!valid) return

  const newCloudConfig = deepCopy(store.cloudConfig)
  let updated = false

  if (
    edituserFormData.nickname !== store.cloudConfig.nbb_account_nickname
    || edituserFormData.title !== store.cloudConfig.nbb_account_title
  ) {
    const response = await resetNickNameAndTitle(edituserFormData.nickname, edituserFormData.title)
    if (response.errno) {
      message.error(`修改昵称/称号失败：${response.errmsg}`)
      return
    }
    newCloudConfig.nbb_account_nickname = edituserFormData.nickname
    newCloudConfig.nbb_account_title = edituserFormData.title
    store.setCloudConfig(newCloudConfig)
    updated = true
  }

  if (edituserFormData.avatar !== store.cloudConfig.nbb_account_avatar) {
    const response = await resetAvatar(edituserFormData.avatar)
    if (response.errno) {
      message.error(`修改头像失败：${response.errmsg}`)
      return
    }
    newCloudConfig.nbb_account_avatar = edituserFormData.avatar
    store.setCloudConfig(newCloudConfig)
    updated = true
  }

  if (updated) {
    message.success('账号资料已更新')
  }
  showModal.value = false
}

const handleSubmit = async () => {
  if (isSubmitting.value) return
  try {
    isSubmitting.value = true
    if (loginAction.value === 'login') {
      await handleLoginSubmit()
    } else if (loginAction.value === 'register') {
      await handleRegisterSubmit()
    } else if (loginAction.value === 'resetpass') {
      await handleResetPassSubmit()
    } else if (loginAction.value === 'edituser') {
      await handleEditUserSubmit()
    }
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err)
    message.error(`提交失败：${errMsg}`)
    console.error('[NBB.Cloud] 表单提交失败:\n', err)
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <MyModal
    v-model:show="showModal"
    max-width="440px"
    :icon="modalIcon"
    :title="modalTitle"
    @on-load="onLoad"
  >
    <div class="auth-modal-body">
      <!-- 登录 / 注册模式：使用与导入导出弹窗一致的分段 Tab -->
      <n-tabs
        v-if="loginAction === 'login' || loginAction === 'register'"
        v-model:value="authSegmentTab"
        type="segment"
        animated
      >
        <n-tab-pane name="login" tab="登录">
          <form class="auth-form" novalidate @submit.prevent="handleSubmit">
            <div class="form-field">
              <label for="login-account" class="field-label">账号</label>
              <n-input
                v-model:value="loginFormData.account"
                placeholder="登录名或邮箱"
                :status="getFieldError('login', 'login-account') ? 'error' : undefined"
                :input-props="{
                  id: 'login-account',
                  name: 'username',
                  autocomplete: 'username',
                  autocapitalize: 'off',
                  autocorrect: 'off',
                  spellcheck: false,
                  enterkeyhint: 'next',
                  required: true,
                  'aria-invalid': getFieldError('login', 'login-account') ? 'true' : 'false',
                  'aria-describedby': getFieldError('login', 'login-account') ? 'login-account-error' : undefined,
                }"
                @blur="markTouched('login-account')"
              />
              <div
                v-if="getFieldError('login', 'login-account')"
                id="login-account-error"
                class="field-error"
              >
                <n-icon :size="14" aria-hidden="true"><ErrorOutlineOutlined /></n-icon>
                <span>{{ getFieldError('login', 'login-account') }}</span>
              </div>
            </div>

            <div class="form-field">
              <div class="field-label-row">
                <label for="login-password" class="field-label">密码</label>
                <n-button
                  text
                  size="tiny"
                  type="primary"
                  attr-type="button"
                  @click="switchAction('resetpass')"
                >
                  忘记密码?
                </n-button>
              </div>
              <n-input
                v-model:value="loginFormData.password"
                type="password"
                show-password-on="click"
                placeholder="请输入密码"
                :status="getFieldError('login', 'login-password') ? 'error' : undefined"
                :input-props="{
                  id: 'login-password',
                  name: 'password',
                  autocomplete: 'current-password',
                  enterkeyhint: 'done',
                  required: true,
                  'aria-invalid': getFieldError('login', 'login-password') ? 'true' : 'false',
                  'aria-describedby': getFieldError('login', 'login-password') ? 'login-password-error' : undefined,
                }"
                @blur="markTouched('login-password')"
              />
              <div
                v-if="getFieldError('login', 'login-password')"
                id="login-password-error"
                class="field-error"
              >
                <n-icon :size="14" aria-hidden="true"><ErrorOutlineOutlined /></n-icon>
                <span>{{ getFieldError('login', 'login-password') }}</span>
              </div>
            </div>

            <div class="form-submit-row">
              <n-button
                type="primary"
                block
                attr-type="submit"
                :loading="isSubmitting"
                :disabled="isSubmitting"
              >
                {{ submitButtonText }}
              </n-button>
            </div>
          </form>
        </n-tab-pane>

        <n-tab-pane name="register" tab="注册">
          <form class="auth-form" novalidate @submit.prevent="handleSubmit">
            <div class="form-field">
              <label for="register-email" class="field-label">邮箱</label>
              <n-input
                v-model:value="registerFormData.email"
                placeholder="you@example.com"
                :status="getFieldError('register', 'register-email') ? 'error' : undefined"
                :input-props="{
                  id: 'register-email',
                  name: 'email',
                  type: 'email',
                  inputmode: 'email',
                  autocomplete: 'email',
                  spellcheck: false,
                  enterkeyhint: 'next',
                  required: true,
                  'aria-invalid': getFieldError('register', 'register-email') ? 'true' : 'false',
                  'aria-describedby': getFieldError('register', 'register-email') ? 'register-email-error' : undefined,
                }"
                @blur="markTouched('register-email')"
              />
              <div
                v-if="getFieldError('register', 'register-email')"
                id="register-email-error"
                class="field-error"
              >
                <n-icon :size="14" aria-hidden="true"><ErrorOutlineOutlined /></n-icon>
                <span>{{ getFieldError('register', 'register-email') }}</span>
              </div>
            </div>

            <div class="form-field">
              <label for="register-verifycode" class="field-label">邮箱验证码</label>
              <div class="verify-row">
                <n-input
                  v-model:value="registerFormData.verifycode"
                  placeholder="请输入验证码"
                  :status="getFieldError('register', 'register-verifycode') ? 'error' : undefined"
                  :input-props="{
                    id: 'register-verifycode',
                    name: 'one-time-code',
                    autocomplete: 'one-time-code',
                    inputmode: 'numeric',
                    enterkeyhint: 'next',
                    required: true,
                    'aria-invalid': getFieldError('register', 'register-verifycode') ? 'true' : 'false',
                    'aria-describedby': getFieldError('register', 'register-verifycode') ? 'register-verifycode-error' : undefined,
                  }"
                  @blur="markTouched('register-verifycode')"
                />
                <n-button
                  secondary
                  type="primary"
                  attr-type="button"
                  class="verify-btn"
                  :disabled="isVerifyCooldown || isSendingVerify"
                  :loading="isSendingVerify"
                  @click="handleSendVerify(registerFormData.email, 'register-email')"
                >
                  {{ verifyButtonText }}
                </n-button>
              </div>
              <div
                v-if="getFieldError('register', 'register-verifycode')"
                id="register-verifycode-error"
                class="field-error"
              >
                <n-icon :size="14" aria-hidden="true"><ErrorOutlineOutlined /></n-icon>
                <span>{{ getFieldError('register', 'register-verifycode') }}</span>
              </div>
            </div>

            <div class="field-pair">
              <div class="form-field">
                <label for="register-loginname" class="field-label">登录名</label>
                <n-input
                  v-model:value="registerFormData.loginname"
                  placeholder="用于登录"
                  :status="getFieldError('register', 'register-loginname') ? 'error' : undefined"
                  :input-props="{
                    id: 'register-loginname',
                    name: 'username',
                    autocomplete: 'username',
                    autocapitalize: 'off',
                    autocorrect: 'off',
                    spellcheck: false,
                    enterkeyhint: 'next',
                    required: true,
                    'aria-invalid': getFieldError('register', 'register-loginname') ? 'true' : 'false',
                    'aria-describedby': getFieldError('register', 'register-loginname') ? 'register-loginname-error' : undefined,
                  }"
                  @blur="markTouched('register-loginname')"
                />
                <div
                  v-if="getFieldError('register', 'register-loginname')"
                  id="register-loginname-error"
                  class="field-error"
                >
                  <n-icon :size="14" aria-hidden="true"><ErrorOutlineOutlined /></n-icon>
                  <span>{{ getFieldError('register', 'register-loginname') }}</span>
                </div>
              </div>

              <div class="form-field">
                <label for="register-nickname" class="field-label">昵称</label>
                <n-input
                  v-model:value="registerFormData.nickname"
                  placeholder="展示名称"
                  show-count
                  clearable
                  :status="getFieldError('register', 'register-nickname') ? 'error' : undefined"
                  :input-props="{
                    id: 'register-nickname',
                    name: 'nickname',
                    autocomplete: 'nickname',
                    enterkeyhint: 'next',
                    required: true,
                    'aria-invalid': getFieldError('register', 'register-nickname') ? 'true' : 'false',
                    'aria-describedby': getFieldError('register', 'register-nickname') ? 'register-nickname-error' : undefined,
                  }"
                  @blur="markTouched('register-nickname')"
                >
                  <template #count="{ value }">
                    <span :class="{ 'count-exceeded': calcDisplayLength(value) > 12 }">
                      {{ calcDisplayLength(value) }}/12
                    </span>
                  </template>
                </n-input>
                <div
                  v-if="getFieldError('register', 'register-nickname')"
                  id="register-nickname-error"
                  class="field-error"
                >
                  <n-icon :size="14" aria-hidden="true"><ErrorOutlineOutlined /></n-icon>
                  <span>{{ getFieldError('register', 'register-nickname') }}</span>
                </div>
              </div>
            </div>

            <div class="form-field">
              <label for="register-password" class="field-label">密码</label>
              <n-input
                v-model:value="registerFormData.password"
                type="password"
                show-password-on="click"
                placeholder="请设置登录密码"
                :status="getFieldError('register', 'register-password') ? 'error' : undefined"
                :input-props="{
                  id: 'register-password',
                  name: 'new-password',
                  autocomplete: 'new-password',
                  enterkeyhint: 'done',
                  required: true,
                  'aria-invalid': getFieldError('register', 'register-password') ? 'true' : 'false',
                  'aria-describedby': getFieldError('register', 'register-password') ? 'register-password-error' : undefined,
                }"
                @blur="markTouched('register-password')"
              />
              <div
                v-if="getFieldError('register', 'register-password')"
                id="register-password-error"
                class="field-error"
              >
                <n-icon :size="14" aria-hidden="true"><ErrorOutlineOutlined /></n-icon>
                <span>{{ getFieldError('register', 'register-password') }}</span>
              </div>
            </div>

            <div class="form-submit-row">
              <n-button
                type="primary"
                block
                attr-type="submit"
                :loading="isSubmitting"
                :disabled="isSubmitting"
              >
                {{ submitButtonText }}
              </n-button>
            </div>
          </form>
        </n-tab-pane>
      </n-tabs>

      <!-- 重置密码 -->
      <div v-else-if="loginAction === 'resetpass'" class="sub-flow-panel">
        <div class="sub-flow-nav">
          <n-button text size="small" attr-type="button" @click="switchAction('login')">
            <template #icon><n-icon><ArrowBackRound /></n-icon></template>
            返回登录
          </n-button>
        </div>

        <form class="auth-form" novalidate @submit.prevent="handleSubmit">
          <div class="form-field">
            <label for="resetpass-email" class="field-label">注册邮箱</label>
            <n-input
              v-model:value="resetpassFormData.email"
              placeholder="请输入注册时填写的邮箱"
              :status="getFieldError('resetpass', 'resetpass-email') ? 'error' : undefined"
              :input-props="{
                id: 'resetpass-email',
                name: 'email',
                type: 'email',
                inputmode: 'email',
                autocomplete: 'email',
                spellcheck: false,
                enterkeyhint: 'next',
                required: true,
                'aria-invalid': getFieldError('resetpass', 'resetpass-email') ? 'true' : 'false',
                'aria-describedby': getFieldError('resetpass', 'resetpass-email') ? 'resetpass-email-error' : undefined,
              }"
              @blur="markTouched('resetpass-email')"
            />
            <div
              v-if="getFieldError('resetpass', 'resetpass-email')"
              id="resetpass-email-error"
              class="field-error"
            >
              <n-icon :size="14" aria-hidden="true"><ErrorOutlineOutlined /></n-icon>
              <span>{{ getFieldError('resetpass', 'resetpass-email') }}</span>
            </div>
          </div>

          <div class="form-field">
            <label for="resetpass-verifycode" class="field-label">邮箱验证码</label>
            <div class="verify-row">
              <n-input
                v-model:value="resetpassFormData.verifycode"
                placeholder="请输入验证码"
                :status="getFieldError('resetpass', 'resetpass-verifycode') ? 'error' : undefined"
                :input-props="{
                  id: 'resetpass-verifycode',
                  name: 'one-time-code',
                  autocomplete: 'one-time-code',
                  inputmode: 'numeric',
                  enterkeyhint: 'next',
                  required: true,
                  'aria-invalid': getFieldError('resetpass', 'resetpass-verifycode') ? 'true' : 'false',
                  'aria-describedby': getFieldError('resetpass', 'resetpass-verifycode') ? 'resetpass-verifycode-error' : undefined,
                }"
                @blur="markTouched('resetpass-verifycode')"
              />
              <n-button
                secondary
                type="primary"
                attr-type="button"
                class="verify-btn"
                :disabled="isVerifyCooldown || isSendingVerify"
                :loading="isSendingVerify"
                @click="handleSendVerify(resetpassFormData.email, 'resetpass-email')"
              >
                {{ verifyButtonText }}
              </n-button>
            </div>
            <div
              v-if="getFieldError('resetpass', 'resetpass-verifycode')"
              id="resetpass-verifycode-error"
              class="field-error"
            >
              <n-icon :size="14" aria-hidden="true"><ErrorOutlineOutlined /></n-icon>
              <span>{{ getFieldError('resetpass', 'resetpass-verifycode') }}</span>
            </div>
          </div>

          <div class="form-field">
            <label for="resetpass-password" class="field-label">新密码</label>
            <n-input
              v-model:value="resetpassFormData.password"
              type="password"
              show-password-on="click"
              placeholder="请输入新的登录密码"
              :status="getFieldError('resetpass', 'resetpass-password') ? 'error' : undefined"
              :input-props="{
                id: 'resetpass-password',
                name: 'new-password',
                autocomplete: 'new-password',
                enterkeyhint: 'done',
                required: true,
                'aria-invalid': getFieldError('resetpass', 'resetpass-password') ? 'true' : 'false',
                'aria-describedby': getFieldError('resetpass', 'resetpass-password') ? 'resetpass-password-error' : undefined,
              }"
              @blur="markTouched('resetpass-password')"
            />
            <div
              v-if="getFieldError('resetpass', 'resetpass-password')"
              id="resetpass-password-error"
              class="field-error"
            >
              <n-icon :size="14" aria-hidden="true"><ErrorOutlineOutlined /></n-icon>
              <span>{{ getFieldError('resetpass', 'resetpass-password') }}</span>
            </div>
          </div>

          <div class="form-submit-row">
            <n-button
              type="primary"
              block
              attr-type="submit"
              :loading="isSubmitting"
              :disabled="isSubmitting"
            >
              {{ submitButtonText }}
            </n-button>
          </div>
        </form>
      </div>

      <!-- 编辑账号资料 -->
      <form
        v-else-if="loginAction === 'edituser'"
        class="auth-form edituser-form"
        novalidate
        @submit.prevent="handleSubmit"
      >
        <div class="profile-preview-card">
          <n-avatar
            :size="50"
            :src="avatarUrl"
            class="profile-preview-avatar"
          />
          <div class="profile-preview-info">
            <div class="profile-preview-name">
              {{ edituserFormData.nickname || '未设置昵称' }}
            </div>
            <div class="profile-preview-title">
              {{ edituserFormData.title || '暂未设置称号' }}
            </div>
          </div>
          <n-button
            v-if="!store.cloudConfig.nbb_account_avatar_vip"
            size="small"
            secondary
            attr-type="button"
            @click="showNbbAvatarSelector = true"
          >
            <template #icon><n-icon><EditOutlined /></n-icon></template>
            更换头像
          </n-button>
        </div>

        <div class="form-field">
          <label for="edituser-nickname" class="field-label">昵称</label>
          <n-input
            v-model:value="edituserFormData.nickname"
            placeholder="请输入昵称"
            show-count
            clearable
            :status="getFieldError('edituser', 'edituser-nickname') ? 'error' : undefined"
            :input-props="{
              id: 'edituser-nickname',
              name: 'nickname',
              autocomplete: 'nickname',
              enterkeyhint: 'next',
              required: true,
              'aria-invalid': getFieldError('edituser', 'edituser-nickname') ? 'true' : 'false',
              'aria-describedby': getFieldError('edituser', 'edituser-nickname') ? 'edituser-nickname-error' : undefined,
            }"
            @blur="markTouched('edituser-nickname')"
          >
            <template #count="{ value }">
              <span :class="{ 'count-exceeded': calcDisplayLength(value) > 12 }">
                {{ calcDisplayLength(value) }} / 12
              </span>
            </template>
          </n-input>
          <div
            v-if="getFieldError('edituser', 'edituser-nickname')"
            id="edituser-nickname-error"
            class="field-error"
          >
            <n-icon :size="14" aria-hidden="true"><ErrorOutlineOutlined /></n-icon>
            <span>{{ getFieldError('edituser', 'edituser-nickname') }}</span>
          </div>
        </div>

        <div class="form-field">
          <div class="field-label-row">
            <label for="edituser-title" class="field-label">称号</label>
            <span class="field-optional">选填</span>
          </div>
          <n-input
            v-model:value="edituserFormData.title"
            placeholder="展示在账号卡片中的称号"
            show-count
            clearable
            :status="getFieldError('edituser', 'edituser-title') ? 'error' : undefined"
            :input-props="{
              id: 'edituser-title',
              name: 'title',
              enterkeyhint: 'done',
              'aria-invalid': getFieldError('edituser', 'edituser-title') ? 'true' : 'false',
              'aria-describedby': getFieldError('edituser', 'edituser-title') ? 'edituser-title-error' : undefined,
            }"
            @blur="markTouched('edituser-title')"
          >
            <template #count="{ value }">
              <span :class="{ 'count-exceeded': calcDisplayLength(value) > 20 }">
                {{ calcDisplayLength(value) }} / 20
              </span>
            </template>
          </n-input>
          <div
            v-if="getFieldError('edituser', 'edituser-title')"
            id="edituser-title-error"
            class="field-error"
          >
            <n-icon :size="14" aria-hidden="true"><ErrorOutlineOutlined /></n-icon>
            <span>{{ getFieldError('edituser', 'edituser-title') }}</span>
          </div>
        </div>

        <div class="edituser-actions">
          <n-button attr-type="button" @click="showModal = false">
            取消
          </n-button>
          <n-button
            type="primary"
            attr-type="submit"
            :loading="isSubmitting"
            :disabled="isSubmitting"
          >
            <template #icon><n-icon><DoneOutlined /></n-icon></template>
            {{ submitButtonText }}
          </n-button>
        </div>
      </form>
    </div>

    <NbbAvatarSelectorModal
      v-model:show="showNbbAvatarSelector"
      v-model:avatar-id="edituserFormData.avatar"
    />
  </MyModal>
</template>

<style scoped>
.auth-modal-body {
  padding-top: 2px;
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 12px;
}

.edituser-form {
  padding-top: 4px;
}

.sub-flow-panel {
  display: flex;
  flex-direction: column;
}

.sub-flow-nav {
  display: flex;
  align-items: center;
  margin-bottom: 2px;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.field-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.field-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text);
  line-height: 1.3;
  cursor: pointer;
}

.field-optional {
  font-size: 12px;
  color: var(--color-text-sub);
}

.field-error {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--color-error);
}

.field-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.verify-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
}

.verify-btn {
  flex-shrink: 0;
  min-width: 104px;
  font-variant-numeric: tabular-nums;
}

.count-exceeded {
  color: var(--color-error);
}

.form-submit-row {
  margin-top: 4px;
}

/* 编辑资料顶部实时预览卡 */
.profile-preview-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  background-color: var(--color-bg-embedded);
  border: 1px solid var(--color-border);
}

.profile-preview-avatar {
  flex-shrink: 0;
  border-radius: 8px;
  background-color: var(--color-bg-modal);
  border: 1px solid var(--color-border);
}

.profile-preview-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.profile-preview-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-preview-title {
  font-size: 12px;
  color: var(--color-text-sub);
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.edituser-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}

@media (max-width: 480px) {
  .field-pair {
    grid-template-columns: 1fr;
    gap: 14px;
  }
}
</style>
