import type { RelicDataGroup, RelicRouteKey } from '@/assets/data'
import { stageGuideLoaders } from '@/assets/contents'
import type { UserData } from '@/types/user-data'

export type StageGuideExpandedMap = UserData['stageGuideExpanded']

/** 判断指定肝武阶段是否存在阶段攻略 */
export function hasStageGuide(groupKey: RelicRouteKey, stageIndex: number): boolean {
  return Boolean(stageGuideLoaders[groupKey]?.[stageIndex])
}

/** 判断指定肝武的某个阶段是否已全职业收集 */
export function isStageAllCollected(
  group: RelicDataGroup,
  progressData: Record<number, number> | undefined,
  stageIndex: number,
): boolean {
  if (!progressData || group.jobs.length === 0) return false
  return group.jobs.every(jobId => (progressData[jobId] ?? -1) >= stageIndex)
}

/** 获取当前已全收集的阶段索引集合 */
export function getCollectedStageIndices(
  group: RelicDataGroup,
  progressData: Record<number, number> | undefined,
): Set<number> {
  const collected = new Set<number>()
  group.targets.forEach((_, stageIndex) => {
    if (isStageAllCollected(group, progressData, stageIndex)) {
      collected.add(stageIndex)
    }
  })
  return collected
}

/** 计算阶段攻略当前应展示的展开状态：优先使用已保存状态，未记录时按未全收集默认展开 */
export function resolveStageGuideExpanded(
  savedExpanded: boolean | undefined,
  allCollected: boolean,
): boolean {
  if (savedExpanded !== undefined) return savedExpanded
  return !allCollected
}

/** 显式保存某个阶段攻略的展开/折叠状态，返回是否产生变更 */
export function setStageGuideExpanded(
  stageGuideExpandedMap: StageGuideExpandedMap,
  groupId: number,
  stageIndex: number,
  expanded: boolean,
): boolean {
  if (!stageGuideExpandedMap[groupId]) {
    stageGuideExpandedMap[groupId] = {}
  }
  if (stageGuideExpandedMap[groupId][stageIndex] === expanded) {
    return false
  }
  stageGuideExpandedMap[groupId][stageIndex] = expanded
  return true
}

/**
 * 首次进入概览页时，将尚未记录状态但已全收集的阶段攻略自动折叠并持久化
 * 返回是否写入了新状态
 */
export function syncInitialAutoCollapsedStages(
  stageGuideExpandedMap: StageGuideExpandedMap,
  group: RelicDataGroup,
  progressData: Record<number, number> | undefined,
  guideExists: (stageIndex: number) => boolean = stageIndex => hasStageGuide(group.rtkey, stageIndex),
): boolean {
  const savedGroupMap = stageGuideExpandedMap[group.id]
  let changed = false

  group.targets.forEach((_, stageIndex) => {
    if (!guideExists(stageIndex)) return
    // 已有显式记录的状态（无论展开或折叠）均保持不变
    if (savedGroupMap?.[stageIndex] !== undefined) return
    if (isStageAllCollected(group, progressData, stageIndex)) {
      if (setStageGuideExpanded(stageGuideExpandedMap, group.id, stageIndex, false)) {
        changed = true
      }
    }
  })

  return changed
}

/**
 * 进度变更后，仅对「由未全收集变为全收集」的阶段攻略自动折叠并持久化，
 * 避免覆盖用户对原本已全收集阶段手动展开的工作状态
 */
export function applyAutoCollapseForNewlyCollectedStages(
  stageGuideExpandedMap: StageGuideExpandedMap,
  group: RelicDataGroup,
  prevCollectedStages: ReadonlySet<number>,
  nextProgressData: Record<number, number> | undefined,
  guideExists: (stageIndex: number) => boolean = stageIndex => hasStageGuide(group.rtkey, stageIndex),
): boolean {
  let changed = false

  group.targets.forEach((_, stageIndex) => {
    if (!guideExists(stageIndex)) return
    if (prevCollectedStages.has(stageIndex)) return
    if (isStageAllCollected(group, nextProgressData, stageIndex)) {
      if (setStageGuideExpanded(stageGuideExpandedMap, group.id, stageIndex, false)) {
        changed = true
      }
    }
  })

  return changed
}
