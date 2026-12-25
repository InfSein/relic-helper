<script setup lang="ts">
import PatchTag from '@/components/ui/PatchTag.vue'
import PageAnchor, { type PageAnchorItem } from '@/components/ui/PageAnchor.vue'
import { relicData } from '@/assets/data'
import { useStore } from '@/stores'
import { useIsMobile } from '@/composables/useIsMobile'
import { InsertChartOutlined } from '@vicons/material'

const store = useStore()
const { isMobile } = useIsMobile()

const relicGroups = computed(() => {
  return Object.values(relicData.relicGroups)
})

const relicStats = computed(() => {
  let totalPointsAcrossAll = 0
  let collectedPointsAcrossAll = 0

  const groupStats = relicGroups.value.map(group => {
    const jobsCount = group.jobs.length
    const stagesCount = group.targets.length
    const totalPoints = jobsCount * stagesCount
    const progressMap = store.userData.relicProgress[group.id] || {}

    let collectedPoints = 0
    group.jobs.forEach(jobId => {
      const currentStage = progressMap[jobId] // -1 表示未开始, 0 表示完成第1阶段
      if (currentStage !== undefined && currentStage >= 0) {
        collectedPoints += (currentStage + 1)
      }
    })

    totalPointsAcrossAll += totalPoints
    collectedPointsAcrossAll += collectedPoints

    return {
      id: group.id,
      key: group.key,
      name: group.name_zh,
      short: group.short_zh,
      totalPoints,
      collectedPoints,
      percentage: Math.floor((collectedPoints / totalPoints) * 100),
    }
  })

  return {
    totalPoints: totalPointsAcrossAll,
    collectedPoints: collectedPointsAcrossAll,
    totalPercentage: Math.floor((collectedPointsAcrossAll / totalPointsAcrossAll) * 100) || 0,
    groups: groupStats
  }
})

// #region 页面书签与移动端锚点下拉跳转
const anchorItems = computed<PageAnchorItem[]>(() => [
  { key: 'summary', title: '汇总数据' },
  ...relicGroups.value.map(g => ({ key: g.key, title: g.name_zh })),
])
// 桌面端使用右侧固定书签目录；移动端隐藏右侧目录，改用顶部 n-select 跳转
const anchorValue = ref<string | null>(null)
const anchorOptions = computed(() =>
  anchorItems.value.map(item => ({ label: item.title, value: item.key })),
)
const jumpToAnchor = (value: string | number) => {
  const el = document.getElementById(String(value))
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  // 跳转后清空选择，使输入框回到 placeholder，便于再次选择同一项
  anchorValue.value = null
}
// #endregion
</script>

<template>
  <div id="pr-main" :class="isMobile ? 'flex flex-col gap-4' : 'flex gap-4'">
    <div class="flex-1 min-w-0">
      <n-h1 id="summary" tabindex="-1" class="anchor-target">汇总数据</n-h1>
      <n-select
        v-if="isMobile"
        v-model:value="anchorValue"
        :options="anchorOptions"
        size="small"
        placeholder="快速跳转到..."
        class="mobile-anchor-select"
        @update:value="jumpToAnchor"
      />
      <div>
        <n-card class="bg-primary/5!" :bordered="false">
          <div class="flex flex-wrap items-center justify-around gap-12 p-2">
            <div class="my-auto flex flex-col items-center gap-4">
              <n-progress
                type="circle"
                :status="relicStats.totalPercentage === 100 ? 'success' : 'info'"
                :percentage="relicStats.totalPercentage"
                :stroke-width="8"
                class="w-36!"
              >
                <div class="text-center">
                  <div class="text-3xl font-black text-primary">{{ relicStats.totalPercentage }}%</div>
                  <div class="text-xs font-medium opacity-50 tracking-wider">
                    <span>{{ relicStats.collectedPoints }}</span>
                    <span class="select-none"> / </span>
                    <span>{{ relicStats.totalPoints }}</span>
                  </div>
                </div>
              </n-progress>
            </div>

            <div class="flex-1 min-w-75">
              <div class="mb-4 text-slate-500 font-bold flex items-center gap-2 uppercase tracking-wide text-xs">
                <n-icon :size="18"><InsertChartOutlined /></n-icon>
                各组进度
              </div>
              <n-grid :x-gap="16" :y-gap="16" :cols="3" responsive="screen" item-responsive>
                <n-grid-item v-for="group in relicStats.groups" :key="group.id" span="3 m:1">
                  <n-card size="small" embedded>
                    <div class="flex justify-between items-center mb-2">
                      <div class="font-bold text-sm">{{ group.name }}</div>
                      <div class="text-xs opacity-60" style="font-family: 'Michroma', sans-serif;">
                        {{ group.collectedPoints }}／{{ group.totalPoints }}
                      </div>
                    </div>
                    <n-progress
                      type="line"
                      :status="group.percentage === 100 ? 'success' : undefined"
                      :percentage="group.percentage"
                      border-radius="4px"
                      :height="14"
                    />
                  </n-card>
                </n-grid-item>
              </n-grid>
            </div>
          </div>
        </n-card>
      </div>

      <n-h1>收集表格</n-h1>
      <template
        v-for="relicGroup in relicGroups"
        :key="relicGroup.key"
      >
        <n-h2 :id="relicGroup.key" tabindex="-1" class="anchor-target">
          {{ relicGroup.name_zh }}
          <div class="ml-2 flex items-center">
            <PatchTag :patch="relicGroup.patch" :belong="relicGroup.name_zh" />
          </div>
        </n-h2>
        <ProgressTable
          :relicGroup="relicGroup"
        />
      </template>
    </div>

    <div v-if="!isMobile" class="w-48 shrink-0">
      <div class="sticky top-8">
        <PageAnchor
          :items="anchorItems"
          scroll-container=".app-main-scroll-container"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
:deep(.n-progress.n-progress--line .n-progress-icon.n-progress-icon--as-text) {
  text-align: right;
}

h2 {
  display: flex;
  align-items: baseline;
}

.anchor-target {
  scroll-margin-top: 24px;
}

.anchor-target:focus {
  outline: none;
}
</style>
