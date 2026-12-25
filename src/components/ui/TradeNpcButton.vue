<script setup lang="ts">
import XivFARImage from './XivFARImage.vue'
import XivMapDetail from './map/XivMapDetail.vue'
import { useIsMobile } from '@/composables/useIsMobile'
import { XivUnpackedNpcs } from '@/assets/data'
import { XivMaps, getPlaceNames } from '@/tools/map'

const { isMobile } = useIsMobile()
const baseUrl = import.meta.env.BASE_URL

interface TradeNpcButtonProps {
  /** 兑换 NPC 的 ID */
  npcId: number
  /** 按钮图标尺寸 */
  size?: number
  /** 手动指定悬浮窗的触发方式 */
  popTrigger?: 'hover' | 'click' | 'manual'
  popStyle?: string
}
const props = defineProps<TradeNpcButtonProps>()

const npc = computed(() => XivUnpackedNpcs[props.npcId])
const npcName = computed(() => (npc.value ? (npc.value.name[2] || npc.value.name[0]) : ''))
const npcSubName = computed(() => (npc.value ? `${npc.value.name[0]} / ${npc.value.name[1]}` : ''))
const mapData = computed(() => (npc.value?.place ? XivMaps[npc.value.place] : undefined))
const hasMapLocation = computed(() => !!(npc.value?.coords && mapData.value))
const fallbackPlaceName = computed(() => {
  if (hasMapLocation.value || !npc.value?.place) return ''
  return getPlaceNames(npc.value.place).name_zh
})
const buttonSize = computed(() => props.size ?? 14)
</script>

<template>
  <n-popover
    v-if="npc"
    :trigger="popTrigger || (isMobile ? 'click' : 'hover')"
    :width="hasMapLocation ? 250 : undefined"
    :placement="isMobile ? 'bottom' : 'right-start'"
    :style="popStyle"
  >
    <template #trigger>
      <n-button
        text
        :aria-label="npcName"
        class="trade-npc-trigger"
        :style="{ width: buttonSize + 'px', height: buttonSize + 'px' }"
      >
        <XivFARImage
          :size="buttonSize"
          :src="`${baseUrl}ui/bag.png`"
          :lazy="false"
        />
      </n-button>
    </template>
    <div class="select-text" @mousedown.stop>
      <div
        class="npc-header"
        :class="{ 'with-map': hasMapLocation }"
      >
        <span class="npc-tag">NPC</span>
        <div class="npc-title">
          <div class="npc-name">{{ npcName }}</div>
          <div class="npc-sub">{{ npcSubName }}</div>
        </div>
        <div v-if="fallbackPlaceName" class="npc-fallback-place">
          {{ fallbackPlaceName }}
        </div>
      </div>
      <XivMapDetail
        v-if="hasMapLocation && mapData && npc.coords"
        :map-data="mapData"
        :flag-x="npc.coords.x"
        :flag-y="npc.coords.y"
        show-map-tag
        show-coordinates
      />
    </div>
  </n-popover>
</template>

<style scoped>
.trade-npc-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  user-select: none;
  transition: transform 0.15s ease;

  &:hover {
    transform: scale(1.1);
  }
  &:active {
    transform: scale(0.95);
  }
}

.npc-header {
  position: relative;
  min-width: 176px;
  max-width: 222px;

  &.with-map {
    border-bottom: 1px solid var(--app-color-border);
    padding-bottom: 8px;
    margin-bottom: 6px;
  }

  .npc-tag {
    position: absolute;
    top: 1px;
    left: 1px;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    padding: 2px 6px;
    border-radius: 2px;
    font-size: 11px;
    line-height: 1;
    user-select: none;
    pointer-events: none;
    background-color: color-mix(in srgb, var(--app-color-info) 15%, transparent);
    color: var(--app-color-info);
  }

  .npc-title {
    text-align: center;
    line-height: 1.1;

    .npc-name {
      font-size: calc(var(--n-font-size, 14px) + 2px);
      padding: 0 44px;
    }

    .npc-sub {
      margin-top: 2px;
      font-size: calc(var(--n-font-size, 14px) - 2px);
      color: var(--app-color-text-sub);
    }
  }

  .npc-fallback-place {
    text-align: center;
    font-size: calc(var(--n-font-size, 14px) - 2px);
    line-height: 1.25;
    margin-top: 4px;
  }
}
</style>
