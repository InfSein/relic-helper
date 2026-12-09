<script setup lang="ts">
import { relicGroupMapByRtKey, type RelicRouteKey } from '@/assets/data'
import LazyXivMarkdown from '@/components/ui/LazyXivMarkdown.vue'
import ProgressTable from '@/components/ProgressTable.vue'
import { stageGuideLoaders, summaryLoaders } from '@/assets/contents'
import { useStore } from '@/stores'
import DemandSummaryPopover from '@/components/DemandSummaryPopover.vue'
import {
  isStageAllCollected,
  resolveStageGuideExpanded,
  setStageGuideExpanded,
  syncInitialAutoCollapsedStages,
} from '@/tools/stage-guide'

const router = useRouter()
const store = useStore()

const groupKey = computed(() => {
  return router.currentRoute.value.params.groupKey as RelicRouteKey
})
const groupData = computed(() => {
  return relicGroupMapByRtKey[groupKey.value]
})

watch(groupData, (group) => {
  if (!group) {
    router.replace('/404')
    return
  }
  const progressData = store.userData.relicProgress[group.id]
  // 首次访问时将已全收集且尚未记录状态的阶段攻略自动折叠并持久化
  if (syncInitialAutoCollapsedStages(store.userData.stageGuideExpanded, group, progressData)) {
    store.updateUserData()
  }
}, { immediate: true })

const stages = computed(() => {
  return groupData.value?.targets?.map((target, stageIndex) => {
    return {
      key: `${groupKey.value}-${stageIndex}`,
      index: stageIndex,
      name_zh: groupData.value.stages_zh[stageIndex],
      targets: target,
      jobs: groupData.value.jobs,
      reqs: groupData.value.stage_reqs[stageIndex],
      prereqs: groupData.value.stage_prereqs?.[stageIndex],
      guideLoader: stageGuideLoaders[groupKey.value]?.[stageIndex]
    }
  }) ?? []
})

const isStageExpanded = (stageIndex: number): boolean => {
  const group = groupData.value
  if (!group) return false
  const saved = store.userData.stageGuideExpanded[group.id]?.[stageIndex]
  const allCollected = isStageAllCollected(group, store.userData.relicProgress[group.id], stageIndex)
  return resolveStageGuideExpanded(saved, allCollected)
}

const handleStageExpandedChange = (
  stageIndex: number,
  stageKey: string,
  expandedNames: Array<string | number> | string | number | null,
) => {
  const group = groupData.value
  if (!group) return
  const expanded = Array.isArray(expandedNames)
    ? expandedNames.includes(stageKey)
    : expandedNames === stageKey
  if (setStageGuideExpanded(store.userData.stageGuideExpanded, group.id, stageIndex, expanded)) {
    store.updateUserData()
  }
}
</script>

<template>
  <div class="p-4">
    <n-h1 class="flex items-center gap-2">
      <span>{{ groupData?.name_zh }} — 概览</span>
      <DemandSummaryPopover v-if="groupData" :relic-group="groupData" target-scope="all" />
    </n-h1>
    <LazyXivMarkdown v-if="summaryLoaders[groupKey]" :loader="summaryLoaders[groupKey]" :skeleton-rows="6" />
    <template v-for="stage in stages" :key="stage.key">
      <n-collapse
        v-if="stage.guideLoader"
        arrow-placement="right"
        class="n-collapse-fix"
        :expanded-names="isStageExpanded(stage.index) ? [stage.key] : []"
        @update:expanded-names="(names) => handleStageExpandedChange(stage.index, stage.key, names)"
      >
        <n-collapse-item :name="stage.key">
          <template #header>
            <div class="flex items-center gap-2">
              <n-h2 class="mb-0!">{{ stage.name_zh }}</n-h2>
              <DemandSummaryPopover v-if="groupData" :relic-group="groupData" target-scope="stage" :stage-index="stage.index" />
            </div>
          </template>
          <LazyXivMarkdown :loader="stage.guideLoader" />
        </n-collapse-item>
      </n-collapse>
      <div v-else class="flex items-center gap-2 my-4">
        <n-h2 class="mb-0!">{{ stage.name_zh }}</n-h2>
        <DemandSummaryPopover v-if="groupData" :relic-group="groupData" target-scope="stage" :stage-index="stage.index" />
      </div>
      <ProgressTable
        :relicGroup="groupData"
        :show-stage-index="stage.index"
      />
    </template>
  </div>
</template>

<style scoped>
.n-collapse-fix {
  margin: 28px 0 20px 0;
}
.n-collapse-fix :deep(.n-collapse-item) {
  border-bottom: none;
}
.n-collapse-fix :deep(.n-collapse-item__header) {
  padding: 0;
}
.n-collapse-fix :deep(.n-collapse-item__content) {
  padding-top: 0;
}
.n-collapse-fix :deep(.n-h2) {
  margin-bottom: 0;
}
</style>
