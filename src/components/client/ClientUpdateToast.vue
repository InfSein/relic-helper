<script setup lang="ts">
import { computed } from 'vue'
import { CloseOutlined, SystemUpdateAltOutlined } from '@vicons/material'
import { registerClientMessageApi, useClientUpdater } from '@/composables/useClientUpdater'

// 注册全局消息实例供侧边栏“检查更新”等顶层菜单动作复用
registerClientMessageApi(useMessage())

const {
  isUpdateReady,
  updateState,
  actionLoading,
  relaunch,
  dismiss,
} = useClientUpdater()

const targetVersionLabel = computed(() => {
  const v = updateState.value?.targetVersion
  return v ? `v${v.replace(/^v/i, '')}` : ''
})
</script>

<template>
  <Transition name="update-toast">
    <div v-if="isUpdateReady" class="client-update-toast" role="status" aria-live="polite">
      <div class="toast-icon">
        <n-icon :size="20">
          <SystemUpdateAltOutlined />
        </n-icon>
      </div>
      <div class="toast-body">
        <div class="toast-title">新版本已就绪</div>
        <div class="toast-desc">
          版本 {{ targetVersionLabel }} 已在后台静默安装，下次打开自动生效。
        </div>
      </div>
      <div class="toast-actions">
        <n-button
          type="primary"
          size="small"
          :loading="actionLoading"
          @click="relaunch"
        >
          立即重启
        </n-button>
        <n-button
          quaternary
          circle
          size="small"
          aria-label="关闭更新提示"
          @click="dismiss"
        >
          <template #icon>
            <n-icon :size="16"><CloseOutlined /></n-icon>
          </template>
        </n-button>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.client-update-toast {
  position: fixed;
  right: 20px;
  bottom: 72px;
  z-index: 2000;
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: min(420px, calc(100vw - 32px));
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--app-color-border);
  background-color: var(--app-color-background-modal);
  color: var(--app-color-text);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
}

.toast-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  flex-shrink: 0;
  color: var(--app-color-primary);
  background-color: rgba(24, 160, 88, 0.12);
}

.toast-body {
  flex: 1;
  min-width: 0;
}

.toast-title {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
}

.toast-desc {
  margin-top: 2px;
  font-size: 12px;
  color: var(--app-color-text-sub);
  line-height: 1.45;
}

.toast-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.update-toast-enter-active,
.update-toast-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.update-toast-enter-from,
.update-toast-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

@media (max-width: 767px) {
  .client-update-toast {
    right: 16px;
    left: 16px;
    bottom: 68px;
    max-width: none;
  }
}
</style>
