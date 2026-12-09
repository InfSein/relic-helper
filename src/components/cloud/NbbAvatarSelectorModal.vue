<script setup lang="ts">
import {
  DoneOutlined,
  FaceRetouchingNaturalOutlined,
} from '@vicons/material'
import MyModal from '@/components/ui/MyModal.vue'
import XivFARImage from '@/components/ui/XivFARImage.vue'
import { getImgCdnUrl } from '@/tools/item'

const showModal = defineModel<boolean>('show', { required: true })
const avatarId = defineModel<number>('avatarId', { required: true })

const selectedAvatar = ref(0)

// NBB Cloud 支持的预设游戏图标 ID 区间
const availableAvatars = computed(() => {
  const min = 64326
  const max = 64467
  const exclude = [64350, 64351, 64460, 64463, 64465]
  return Array.from(
    { length: max - min + 1 },
    (_, i) => i + min,
  ).filter(n => !exclude.includes(n))
})

const onLoad = () => {
  selectedAvatar.value = avatarId.value || 64384
}

const handleAvatarButtonClick = (aid: number) => {
  if (selectedAvatar.value === aid) {
    handleSubmit()
  } else {
    selectedAvatar.value = aid
  }
}

const handleSubmit = () => {
  avatarId.value = selectedAvatar.value
  showModal.value = false
}
</script>

<template>
  <MyModal
    v-model:show="showModal"
    :icon="FaceRetouchingNaturalOutlined"
    title="选择头像"
    max-width="480px"
    @on-load="onLoad"
  >
    <div class="avatar-selector-body">
      <n-scrollbar style="height: 280px;">
        <div class="avatar-grid" role="listbox" aria-label="预设头像列表">
          <button
            v-for="aid in availableAvatars"
            :key="`avatar-${aid}`"
            type="button"
            class="avatar-option"
            :class="{ 'is-selected': selectedAvatar === aid }"
            :title="`图标 #${aid}`"
            :aria-pressed="selectedAvatar === aid"
            @click="handleAvatarButtonClick(aid)"
          >
            <XivFARImage
              :src="getImgCdnUrl(aid)"
              :size="36"
            />
          </button>
        </div>
      </n-scrollbar>

      <div class="selector-footer">
        <n-button @click="showModal = false">
          取消
        </n-button>
        <n-button type="primary" @click="handleSubmit">
          <template #icon>
            <n-icon><DoneOutlined /></n-icon>
          </template>
          确定选择
        </n-button>
      </div>
    </div>
  </MyModal>
</template>

<style scoped>
.avatar-selector-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 2px;
}

.selector-preview-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 8px;
  background-color: var(--color-bg-embedded);
  border: 1px solid var(--color-border);
}

.preview-thumb {
  flex-shrink: 0;
  border-radius: 6px;
}

.preview-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.preview-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
}

.preview-hint {
  font-size: 12px;
  color: var(--color-text-sub);
}

.avatar-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(46px, 1fr));
  gap: 6px;
  padding: 6px;
  border-radius: 8px;
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-embedded);
}

.avatar-option {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  padding: 3px;
  border-radius: 6px;
  border: 2px solid transparent;
  background-color: transparent;
  cursor: pointer;
  transition: background-color 0.14s ease, border-color 0.14s ease, transform 0.12s ease;
}

.avatar-option:hover {
  background-color: var(--color-bg-hover);
}

.avatar-option:active {
  transform: scale(0.95);
}

.avatar-option:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.avatar-option.is-selected {
  border-color: var(--color-primary);
  background-color: color-mix(in srgb, var(--color-primary) 14%, transparent);
}

.selector-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

@media (prefers-reduced-motion: reduce) {
  .avatar-option {
    transition: none;
  }

  .avatar-option:active {
    transform: none;
  }
}
</style>
