<script setup lang="ts">
import {
  CloudSyncOutlined,
  EditOutlined,
  KeyboardArrowDownRound,
  LogInOutlined,
  LogOutOutlined,
  PersonAddAlt1Outlined,
  PersonOutlineOutlined,
} from '@vicons/material'
import { useStore } from '@/stores'
import useCloud from '@/composables/useCloud'
import { useIsMobile } from '@/composables/useIsMobile'
import { fixCloudConfig } from '@/types/cloud'
import { useDialog } from '@/utils/dialog'
import type { LoginModalTab } from './LoginModal.vue'

interface AccountViewProps {
  /** 是否以移动端抽屉卡片样式展示 */
  mobileCard?: boolean
  /** 是否以 hqhelper 风格的紧凑圆角胶囊样式展示 */
  capsule?: boolean
}
const props = withDefaults(defineProps<AccountViewProps>(), {
  mobileCard: false,
  capsule: false,
})

const emit = defineEmits<{
  (e: 'openLogin', tab: LoginModalTab): void
  (e: 'openCloudSync'): void
}>()

const store = useStore()
const message = useMessage()
const { confirmWarning } = useDialog()
const { isMobile } = useIsMobile()
const {
  avatarUrl,
  userNickName,
  userLoggedIn,
  userTitle,
} = useCloud()

const wrapper = ref<HTMLElement>()
const showPopover = ref(false)
const useMobileStyle = computed(() => props.mobileCard || isMobile.value)

/** 是否存在有效的非占位称号 */
const hasValidTitle = computed(() => {
  return userLoggedIn.value && !!userTitle.value && userTitle.value !== '-'
})

const openLogin = (tab: LoginModalTab) => {
  showPopover.value = false
  emit('openLogin', tab)
}

const openCloudSync = () => {
  showPopover.value = false
  emit('openCloudSync')
}

const handleDesktopTriggerClick = () => {
  if (!userLoggedIn.value) {
    openLogin('login')
  } else {
    showPopover.value = !showPopover.value
  }
}

const handleLogout = async () => {
  showPopover.value = false
  if (!await confirmWarning('确认要退出当前账号吗?')) {
    return
  }
  store.setCloudConfig(fixCloudConfig())
  message.success('已退出登录')
}
</script>

<template>
  <!-- 移动端抽屉内直接展开为账号卡片，避免抽屉套浮层 -->
  <div v-if="useMobileStyle" ref="wrapper" class="mobile-account-card">
    <template v-if="userLoggedIn">
      <div class="identity-row">
        <n-avatar
          :size="40"
          :src="avatarUrl"
          class="account-avatar"
        />
        <div class="identity-meta">
          <div class="identity-name">{{ userNickName }}</div>
          <div v-if="hasValidTitle" class="identity-title">{{ userTitle }}</div>
        </div>
      </div>

      <div class="mobile-actions">
        <n-button type="primary" block size="small" @click="openCloudSync">
          <template #icon><n-icon><CloudSyncOutlined /></n-icon></template>
          云端同步
        </n-button>
        <div class="mobile-sub-actions">
          <n-button size="small" secondary type="info" @click="openLogin('edituser')">
            <template #icon><n-icon><EditOutlined /></n-icon></template>
            编辑
          </n-button>
          <n-button size="small" secondary type="error" @click="handleLogout">
            <template #icon><n-icon><LogOutOutlined /></n-icon></template>
            退出
          </n-button>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="guest-header">
        <div class="guest-badge">
          <n-icon :size="18"><CloudSyncOutlined /></n-icon>
        </div>
        <div class="guest-copy">
          <div class="identity-name">未登录</div>
          <div class="identity-desc">登录后可在多设备同步进度</div>
        </div>
      </div>
      <div class="mobile-sub-actions">
        <n-button type="primary" size="small" @click="openLogin('login')">
          登录
        </n-button>
        <n-button size="small" @click="openLogin('register')">
          注册
        </n-button>
      </div>
    </template>
  </div>

  <!-- 桌面端顶部栏入口：与左侧工具按钮共享 quaternary 风格与高度 -->
  <n-popover
    v-else
    v-model:show="showPopover"
    placement="bottom-end"
    trigger="hover"
    :show-arrow="false"
    :delay="80"
    :duration="160"
    style="padding: 12px; width: 236px;"
  >
    <template #trigger>
      <n-button
        v-if="props.capsule"
        round
        strong
        secondary
        size="small"
        class="header-account-capsule"
        :aria-label="userLoggedIn ? `账号：${userNickName}` : '登录账号'"
        @click="handleDesktopTriggerClick"
      >
        <template v-if="userLoggedIn">
          <span class="trigger-content trigger-content--capsule">
            <n-avatar
              :size="16"
              :src="avatarUrl"
              class="trigger-avatar trigger-avatar--capsule"
            />
            <span class="trigger-name">{{ userNickName }}</span>
          </span>
        </template>
        <template v-else>
          <span class="trigger-content trigger-content--capsule">
            <n-icon :size="15"><PersonOutlineOutlined /></n-icon>
            <span class="trigger-name">登录</span>
          </span>
        </template>
      </n-button>
      <n-button
        v-else
        quaternary
        class="header-account-trigger"
        :aria-label="userLoggedIn ? `账号：${userNickName}` : '登录账号'"
        @click="handleDesktopTriggerClick"
      >
        <template v-if="userLoggedIn">
          <span class="trigger-content">
            <n-avatar
              :size="22"
              :src="avatarUrl"
              class="trigger-avatar"
            />
            <span class="trigger-name">{{ userNickName }}</span>
            <n-icon
              :size="16"
              class="trigger-caret"
              :class="{ 'is-open': showPopover }"
            >
              <KeyboardArrowDownRound />
            </n-icon>
          </span>
        </template>
        <template v-else>
          <span class="trigger-content">
            <n-icon :size="18"><PersonOutlineOutlined /></n-icon>
            <span class="trigger-name">登录</span>
          </span>
        </template>
      </n-button>
    </template>

    <div ref="wrapper" class="account-popover">
      <template v-if="userLoggedIn">
        <div class="identity-row">
          <n-avatar
            :size="38"
            :src="avatarUrl"
            class="account-avatar"
          />
          <div class="identity-meta">
            <div class="identity-name">{{ userNickName }}</div>
            <div v-if="hasValidTitle" class="identity-title">{{ userTitle }}</div>
          </div>
        </div>

        <n-divider style="margin: 10px 0 6px;" />

        <div class="menu-list">
          <button type="button" class="menu-item menu-item-primary" @click="openCloudSync">
            <n-icon :size="16" class="menu-item-icon"><CloudSyncOutlined /></n-icon>
            <span>云端同步</span>
          </button>
          <button type="button" class="menu-item" @click="openLogin('edituser')">
            <n-icon :size="16" class="menu-item-icon"><EditOutlined /></n-icon>
            <span>编辑资料</span>
          </button>
        </div>

        <n-divider style="margin: 6px 0;" />

        <div class="menu-list">
          <button type="button" class="menu-item menu-item-danger" @click="handleLogout">
            <n-icon :size="16" class="menu-item-icon"><LogOutOutlined /></n-icon>
            <span>退出登录</span>
          </button>
        </div>
      </template>

      <template v-else>
        <div class="guest-header">
          <div class="guest-badge">
            <n-icon :size="18"><CloudSyncOutlined /></n-icon>
          </div>
          <div class="guest-copy">
            <div class="identity-name">未登录</div>
            <div class="identity-desc">登录后可在多设备同步进度</div>
          </div>
        </div>

        <n-divider style="margin: 10px 0 6px;" />

        <div class="menu-list">
          <button type="button" class="menu-item menu-item-primary" @click="openLogin('login')">
            <n-icon :size="16" class="menu-item-icon"><LogInOutlined /></n-icon>
            <span>登录</span>
          </button>
          <button type="button" class="menu-item" @click="openLogin('register')">
            <n-icon :size="16" class="menu-item-icon"><PersonAddAlt1Outlined /></n-icon>
            <span>注册</span>
          </button>
        </div>
      </template>

      <div class="provider-footer">Powered by NBB Cloud</div>
    </div>
  </n-popover>
</template>

<style scoped>
.header-account-trigger {
  padding-left: 8px;
  padding-right: 8px;
}

.header-account-capsule {
  height: 28px;
  padding: 0 12px !important;
}

.trigger-content {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  line-height: 1;
}

.trigger-content--capsule {
  gap: 5px;
}

.trigger-avatar {
  flex-shrink: 0;
  border-radius: 5px;
  background-color: var(--color-bg-embedded);
  border: 1px solid var(--color-border);
}

.trigger-avatar--capsule {
  border-radius: 999px;
}

.trigger-name {
  font-size: 13px;
  font-weight: 500;
  max-width: 112px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trigger-caret {
  opacity: 0.55;
  margin-left: -3px;
  transition: transform 0.18s ease, opacity 0.18s ease;
}

.trigger-caret.is-open {
  transform: rotate(180deg);
  opacity: 0.9;
}

/* 移动端抽屉账号卡 */
.mobile-account-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: 8px;
  background-color: var(--color-bg-embedded);
  border: 1px solid var(--color-border);
}

.mobile-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mobile-sub-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

/* 共享身份信息排版 */
.identity-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.account-avatar {
  flex-shrink: 0;
  border-radius: 6px;
  background-color: var(--color-bg-embedded);
  border: 1px solid var(--color-border);
}

.identity-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.identity-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text);
  line-height: 1.3;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.identity-title {
  font-size: 12px;
  color: var(--color-text-sub);
  line-height: 1.3;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.identity-desc {
  font-size: 12px;
  color: var(--color-text-sub);
  line-height: 1.4;
}

.uid-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
  padding: 1px 6px;
  border: none;
  border-radius: 4px;
  background-color: var(--color-bg-embedded);
  color: var(--color-text-sub);
  font-size: 11px;
  line-height: 1.4;
  cursor: pointer;
  transition: color 0.16s ease, background-color 0.16s ease;
}

.uid-chip:hover {
  color: var(--color-text);
  background-color: var(--color-bg-hover);
}

.uid-chip:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.uid-text {
  font-variant-numeric: tabular-nums;
}

/* 桌面端 Popover 菜单 */
.account-popover {
  display: flex;
  flex-direction: column;
}

.guest-header {
  display: flex;
  align-items: center;
  gap: 10px;
}

.guest-badge {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-primary);
  background-color: color-mix(in srgb, var(--color-primary) 12%, transparent);
}

.guest-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.menu-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: var(--color-text);
  font-size: 13px;
  line-height: 1.3;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, transform 0.12s ease;
}

.menu-item:hover {
  background-color: var(--color-bg-hover);
}

.menu-item:active {
  transform: scale(0.985);
}

.menu-item:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -1px;
}

.menu-item-icon {
  flex-shrink: 0;
  color: var(--color-text-sub);
  transition: color 0.15s ease;
}

.menu-item:hover .menu-item-icon {
  color: var(--color-text);
}

.menu-item-primary .menu-item-icon {
  color: var(--color-primary);
}

.menu-item-primary:hover {
  color: var(--color-primary);
}

.menu-item-primary:hover .menu-item-icon {
  color: var(--color-primary);
}

.menu-item-danger {
  color: var(--color-error);
}

.menu-item-danger .menu-item-icon {
  color: var(--color-error);
}

.menu-item-danger:hover {
  background-color: color-mix(in srgb, var(--color-error) 10%, transparent);
}

.menu-item-danger:hover .menu-item-icon {
  color: var(--color-error);
}

.provider-footer {
  margin-top: 12px;
  font-size: 11px;
  line-height: 1.2;
  color: var(--color-text-sub);
  opacity: 0.72;
  text-align: center;
  user-select: none;
}

@media (prefers-reduced-motion: reduce) {
  .trigger-caret,
  .menu-item,
  .uid-chip {
    transition: none;
  }

  .menu-item:active {
    transform: none;
  }
}
</style>
