<script setup lang="ts">
import XivFARImage from '../XivFARImage.vue'
import { useIsMobile } from '@/composables/useIsMobile'
import { calculateMapScale, type XivMapAetheryteInfo, type XivMapInfo } from '@/tools/map'

const { isMobile } = useIsMobile()
const baseUrl = import.meta.env.BASE_URL

interface MapButtonProps {
  mapData: XivMapInfo,
  mapSize: number,
  flagX: number,
  flagY: number
}
const props = defineProps<MapButtonProps>()

// 根据地图缩放系数将游戏坐标换算为画布像素比例
const mapScale = computed(() => {
  return calculateMapScale(props.mapSize, props.mapData.size_factor)
})

const getPositionStyle = (x: number, y: number) => {
  return {
    left: `${(x - 1) * mapScale.value}px`,
    top: `${(y - 1) * mapScale.value}px`,
    width: '16px',
    height: '16px'
  }
}
const getAetheryteName = (aetheryte: XivMapAetheryteInfo) => {
  return aetheryte[`name_zh`]
}

const isMapLoaded = ref(false)

const handleMapLoad = () => {
  isMapLoaded.value = true
}

// 切换地图图片地址时，先隐藏标记图层，待新地图加载完成后再显示
watch(
  () => props.mapData.map_src,
  () => {
    isMapLoaded.value = false
  }
)
</script>

<template>
  <div class="map-wrapper">
    <div class="map-content" :style="{ width: mapSize + 'px', height: mapSize + 'px' }">
      <!-- 地图 -->
      <XivFARImage
        class="map-image"
        :size="mapSize"
        :src="mapData.map_src"
        @load="handleMapLoad"
      />
      <div v-show="isMapLoaded" class="markers-overlay">
        <!-- 目的地旗帜 -->
        <n-tooltip
          :trigger="isMobile ? 'click' : 'hover'"
          :show-arrow="false"
          :keep-alive-on-hover="false"
          style="padding: 4px 8px;"
          content-style="padding: 0;"
        >
          <template #trigger>
            <XivFARImage
              class="marker flag"
              :src="`${baseUrl}ui/flag.png`"
              :lazy="false"
              :style="getPositionStyle(flagX, flagY)"
            />
          </template>
          <div class="aetheryte-tooltip">
            <p>{{ `(X: ${flagX.toFixed(1)}, Y: ${flagY.toFixed(1)})` }}</p>
          </div>
        </n-tooltip>
        <!-- 以太之光 -->
        <template v-for="aetheryte in mapData.aetherytes" :key="aetheryte.x + '-' + aetheryte.y">
          <n-tooltip
            :trigger="isMobile ? 'click' : 'hover'"
            :show-arrow="false"
            :keep-alive-on-hover="false"
            style="padding: 4px 8px;"
            content-style="padding: 0;"
          >
            <template #trigger>
              <XivFARImage
                class="marker aetheryte"
                :src="`${baseUrl}ui/aetheryte.png`"
                :lazy="false"
                :style="getPositionStyle(aetheryte.x, aetheryte.y)"
              />
            </template>
            <div class="aetheryte-tooltip">
              <p>{{ getAetheryteName(aetheryte) }}</p>
            </div>
          </n-tooltip>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.map-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;

  .map-content {
    position: relative;
    overflow: hidden;

    .map-image {
      display: block;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    .markers-overlay {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;

      .marker {
        position: absolute;
        transform: translate(-50%, -50%);
        z-index: 1;
        pointer-events: auto;
      }
    }
  }
}

.aetheryte-tooltip {
  text-align: center;
  font-size: 12px;
}
</style>
