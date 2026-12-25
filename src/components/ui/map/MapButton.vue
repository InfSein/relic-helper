<script setup lang="ts">
import XivFARImage from '../XivFARImage.vue'
import XivMapDetail from './XivMapDetail.vue'
import { useIsMobile } from '@/composables/useIsMobile'
import type { XivMapInfo } from '@/tools/map'

const { isMobile } = useIsMobile()
const baseUrl = import.meta.env.BASE_URL

interface MapButtonProps {
  size: number,
  mapData: XivMapInfo,
  flagX: number,
  flagY: number,
  /** 手动指定悬浮窗的触发方式 */
  popTrigger?: 'hover' | 'click' | 'manual'
  popStyle?: string
  /** 禁用自身的 popover，仅渲染图标（用于父级已提供 popover 的场景） */
  noPopover?: boolean
}
defineProps<MapButtonProps>()
</script>

<template>
  <n-popover
    v-if="!noPopover"
    :trigger="popTrigger || (isMobile ? 'click' : 'hover')"
    :width="250"
    :placement="isMobile ? 'bottom' : 'right-start'"
    :style="popStyle"
  >
    <template #trigger>
      <XivFARImage
        :size="size"
        :src="`${baseUrl}ui/map.png`"
      />
    </template>
    <XivMapDetail
      :map-data="mapData"
      :flag-x="flagX"
      :flag-y="flagY"
    />
  </n-popover>
  <XivFARImage
    v-else
    :size="size"
    :src="`${baseUrl}ui/map.png`"
  />
</template>

<style scoped>
</style>
