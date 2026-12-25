<script setup lang="ts">
import {
  OpenInNewFilled,
} from '@vicons/material'
import XivMap from './XivMap.vue'
import XivFARImage from '../XivFARImage.vue'
import { getNearestAetheryte, type XivMapInfo } from '@/tools/map'

interface XivMapDetailProps {
  /** 地图数据 */
  mapData: XivMapInfo
  /** 目标 X 坐标 */
  flagX: number
  /** 目标 Y 坐标 */
  flagY: number
  /** 地图尺寸(px)，默认 222 */
  mapSize?: number
  /** 是否在地图下方以小字展示坐标 */
  showCoordinates?: boolean
  /** 是否在区块左上角显示「地图」标签 */
  showMapTag?: boolean
}
const props = defineProps<XivMapDetailProps>()

const baseUrl = import.meta.env.BASE_URL

const getMapName = () => {
  return props.mapData.name_zh
}
const getMapSubName = () => {
  return props.mapData.name_ja + ' / ' + props.mapData.name_en
}

const handleOpenCafeMap = () => {
  window.open(`https://map.wakingsands.com/#f=mark&id=${props.mapData.map_id}&x=${props.flagX}&y=${props.flagY}`)
}
</script>

<template>
  <div class="map relative w-full">
    <span
      v-if="showMapTag"
      class="map-tag"
    >
      地图
    </span>
    <div class="title">
      <div class="main" :class="{ 'px-11': showMapTag }">{{ getMapName() }}</div>
      <div class="subs">{{ getMapSubName() }}</div>
    </div>
    <XivMap
      :map-data="props.mapData"
      :map-size="mapSize ?? 222"
      :flag-x="props.flagX"
      :flag-y="props.flagY"
    />
    <div v-if="showCoordinates" class="coords-text">
      {{ `(X: ${flagX.toFixed(1)}, Y: ${flagY.toFixed(1)})` }}
    </div>
    <div class="footer">
      <div v-if="props.mapData.aetherytes.length" class="recommended-aetheryte">
        <span>推荐</span>
        <span style="vertical-align: middle;">
          <XivFARImage
            :size="14"
            :src="`${baseUrl}ui/aetheryte.png`"
          />
        </span>
        <span>
          {{ getNearestAetheryte(props.mapData, props.flagX, props.flagY)?.name_zh }}
        </span>
      </div>
      <div class="actions">
        <n-button size="small" @click="handleOpenCafeMap">
          <template #icon>
            <n-icon><OpenInNewFilled /></n-icon>
          </template>
          在FFCAFE中打开
        </n-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.map {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;

  .map-tag {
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
    background-color: color-mix(in srgb, var(--app-color-primary) 15%, transparent);
    color: var(--app-color-primary);
  }

  .title {
    line-height: 1.1;
    text-align: center;

    .main {
      font-size: calc(var(--n-font-size, 14px) + 2px);
    }
    .subs {
      margin-top: 2px;
      font-size: calc(var(--n-font-size, 14px) - 2px);
      color: var(--app-color-text-sub);
    }
  }

  .coords-text {
    width: 100%;
    text-align: center;
    font-size: calc(var(--n-font-size, 14px) - 2px);
    color: var(--app-color-text-sub);
    line-height: 1.2;
  }

  .footer {
    width: 100%;
    text-align: left;
  }
}
</style>
