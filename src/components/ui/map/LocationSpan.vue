<script setup lang="ts">
import MapButton from './MapButton.vue'
import XivMapDetail from './XivMapDetail.vue'
import { useIsMobile } from '@/composables/useIsMobile'
import { XivMaps, getPlaceNames } from '@/tools/map'

const { isMobile } = useIsMobile()

interface LocationSpanProps {
  placeId: number,
  placeName?: string,
  coordinateX: number,
  coordinateY: number,

  size?: number,
  hideMapName?: boolean,
  hideCoordinates?: boolean,
  hideMapButton?: boolean
  /** 手动指定地图按钮悬浮窗的触发方式 */
  popTrigger?: 'hover' | 'click' | 'manual'
  popStyle?: string
  inline?: boolean
}
const props = defineProps<LocationSpanProps>()

const placeName = computed(() => {
  if (props.placeName) {
    return props.placeName
  }
  return XivMaps[props.placeId]?.name_zh ?? getPlaceNames(props.placeId).name_zh
})

const mapData = computed(() => {
  return XivMaps[props.placeId]
})
const showMapButton = computed(() => {
  return !props.hideMapButton && !!mapData.value
})
const mapButtonSize = computed(() => {
  return props.size ?? 14
})
</script>

<template>
  <!-- inline 模式：整体可悬浮弹出地图 -->
  <n-popover
    v-if="inline && showMapButton && mapData"
    :trigger="popTrigger || (isMobile ? 'click' : 'hover')"
    :width="250"
    :placement="isMobile ? 'bottom' : 'right-start'"
    :style="popStyle"
  >
    <template #trigger>
      <span class="container-inline">
        <MapButton
          :size="mapButtonSize"
          :map-data="mapData"
          :flag-x="coordinateX"
          :flag-y="coordinateY"
          no-popover
        />
        <span v-if="!hideMapName">{{ placeName }}</span>
        <span v-if="!hideCoordinates">{{ `(${coordinateX.toFixed(1)}, ${coordinateY.toFixed(1)})` }}</span>
      </span>
    </template>
    <XivMapDetail
      :map-data="mapData"
      :flag-x="coordinateX"
      :flag-y="coordinateY"
    />
  </n-popover>
  <span v-else-if="inline" class="container-inline">
    <span v-if="!hideMapName">{{ placeName }}</span>
    <span v-if="!hideCoordinates">{{ `(${coordinateX.toFixed(1)}, ${coordinateY.toFixed(1)})` }}</span>
  </span>
  <div v-else class="container">
    <span v-if="!hideMapName">{{ placeName }}</span>
    <span v-if="!hideCoordinates">{{ `(${coordinateX.toFixed(1)}, ${coordinateY.toFixed(1)})` }}</span>
    <span
      v-if="showMapButton && mapData"
      class="map-button no-select"
      :style="{
        lineHeight: mapButtonSize + 'px'
      }"
    >
      <MapButton
        :size="mapButtonSize"
        :map-data="mapData"
        :flag-x="coordinateX"
        :flag-y="coordinateY"
        :pop-trigger="popTrigger"
        :pop-style="popStyle"
      />
    </span>
  </div>
</template>

<style scoped>
.container > *:not(:first-child) {
  margin-left: 3px;
}
.container-inline {
  display: inline-flex;
  align-items: center;
  vertical-align: text-bottom;
  line-height: normal;
  gap: 3px;
  position: relative;
  top: 3px;
  border: 1px solid transparent;
  border-radius: 4px;
  padding: 1px 4px;

  &:hover {
    background-color: var(--app-color-background-hover);
  }
}
.map-button {
  vertical-align: middle;
}
</style>
