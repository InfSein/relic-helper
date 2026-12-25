import {
  type ItemTradeInfo,
  type RelicDataGroup,
  XivUnpackedTradeMap,
} from '@/assets/data'
import { getTomestoneFallbackName, isTomestone } from '@/constants/tomestones'
import { getItemInfo, type ItemInfo } from './item'

export interface DemandItemInfo {
  itemId: number
  itemInfo: ItemInfo
  needCount: number
  category: 'tomestone' | 'craft' | 'other'
  tradeDetails?: {
    costId: number
    costName: string
    costCount: number
    receiveCount: number
    totalTomestonesNeeded: number
  }
}

export interface TomestoneSummary {
  costId: number
  costName: string
  totalNeeded: number
}

export interface RelicDemandResult {
  tomestoneItems: DemandItemInfo[]
  craftItems: DemandItemInfo[]
  otherItems: DemandItemInfo[]
  tomestoneSummaries: TomestoneSummary[]
  hasAnyDemand: boolean
}

/**
 * 沿兑换链（含 tradeAlter 备选兑换项）查找使用神典石兑换的条目
 * 例如新解包中加入军票兑换后，神秘结晶的诗学兑换项会位于 tradeAlter 中
 */
const findTomestoneTrade = (tradeInfo?: ItemTradeInfo): ItemTradeInfo | undefined => {
  let current = tradeInfo
  while (current) {
    if (isTomestone(current.costId)) {
      return current
    }
    current = current.tradeAlter
  }
  return undefined
}

/**
 * 内部分类与归类辅助函数，支持按照道具 ID 升序排序
 */
const classifyAndSortItems = (itemNeedMap: Map<number, number>): RelicDemandResult => {
  const tomestoneItems: DemandItemInfo[] = []
  const craftItems: DemandItemInfo[] = []
  const otherItems: DemandItemInfo[] = []
  const tomestoneTotalsMap = new Map<number, { costName: string; totalNeeded: number }>()

  itemNeedMap.forEach((needCount, itemId) => {
    if (needCount <= 0) return

    const itemInfo = getItemInfo(itemId)
    const tomestoneTrade = findTomestoneTrade(XivUnpackedTradeMap[itemId])

    // 检查是否直接就是点数货币
    if (isTomestone(itemId)) {
      const costName = itemInfo.name_zh || getTomestoneFallbackName(itemId)
      tomestoneItems.push({
        itemId,
        itemInfo,
        needCount,
        category: 'tomestone',
        tradeDetails: {
          costId: itemId,
          costName,
          costCount: 1,
          receiveCount: 1,
          totalTomestonesNeeded: needCount,
        },
      })

      // 汇总点数需求
      const currentTomestoneTotal = tomestoneTotalsMap.get(itemId) || { costName, totalNeeded: 0 }
      currentTomestoneTotal.totalNeeded += needCount
      tomestoneTotalsMap.set(itemId, currentTomestoneTotal)
    }
    // 检查是否为点数兑换道具（支持检索 tradeAlter 链）
    else if (tomestoneTrade) {
      const costItemInfo = getItemInfo(tomestoneTrade.costId)
      const costName = costItemInfo.name_zh || getTomestoneFallbackName(tomestoneTrade.costId)
      const receiveCount = tomestoneTrade.receiveCount || 1
      const costCount = tomestoneTrade.costCount
      const totalTomestonesNeeded = Math.ceil(needCount / receiveCount) * costCount

      tomestoneItems.push({
        itemId,
        itemInfo,
        needCount,
        category: 'tomestone',
        tradeDetails: {
          costId: tomestoneTrade.costId,
          costName,
          costCount,
          receiveCount,
          totalTomestonesNeeded,
        },
      })

      // 汇总点数需求
      const currentTomestoneTotal = tomestoneTotalsMap.get(tomestoneTrade.costId) || { costName, totalNeeded: 0 }
      currentTomestoneTotal.totalNeeded += totalTomestonesNeeded
      tomestoneTotalsMap.set(tomestoneTrade.costId, currentTomestoneTotal)
    }
    // 检查是否为制作道具
    // 注：recipes 表以配方 ID 为键，物品对应的配方需经 itemInfo.craftInfo 获取
    else if (itemInfo.craftInfo?.recipeId) {
      craftItems.push({
        itemId,
        itemInfo,
        needCount,
        category: 'craft',
      })
    }
    // 其他道具
    else {
      otherItems.push({
        itemId,
        itemInfo,
        needCount,
        category: 'other',
      })
    }
  })

  // 按道具 ID 升序排序
  tomestoneItems.sort((a, b) => a.itemId - b.itemId)
  craftItems.sort((a, b) => a.itemId - b.itemId)
  otherItems.sort((a, b) => a.itemId - b.itemId)

  const tomestoneSummaries: TomestoneSummary[] = Array.from(tomestoneTotalsMap.entries()).map(([costId, val]) => ({
    costId,
    costName: val.costName,
    totalNeeded: val.totalNeeded,
  }))

  const hasAnyDemand = tomestoneItems.length > 0 || craftItems.length > 0 || otherItems.length > 0

  return {
    tomestoneItems,
    craftItems,
    otherItems,
    tomestoneSummaries,
    hasAnyDemand,
  }
}

/**
 * 根据当前进度与目标进度计算所需道具并分组归类
 */
export const calcRelicDemand = (
  group: RelicDataGroup,
  currentProgress: Record<number, number>,
  currentPreProgress: number,
  targetProgress: Record<number, number>,
  targetPreProgress: number
): RelicDemandResult => {
  const itemNeedMap = new Map<number, number>()

  // 1. 统计前置任务物品需求
  if (group.stage_prereqs) {
    group.stage_prereqs.forEach((prereqItems, stageIndex) => {
      if (!prereqItems || prereqItems.length === 0) return
      if (targetPreProgress >= stageIndex && currentPreProgress < stageIndex) {
        prereqItems.forEach(([itemId, count]) => {
          const currentNeed = itemNeedMap.get(itemId) || 0
          itemNeedMap.set(itemId, currentNeed + count)
        })
      }
    })
  }

  // 2. 统计各职业各阶段物品需求
  group.jobs.forEach(jobId => {
    const currStage = currentProgress[jobId] ?? -1
    const targStage = targetProgress[jobId] ?? -1
    if (targStage > currStage) {
      for (let s = currStage + 1; s <= targStage; s++) {
        const reqs = group.stage_reqs[s]
        if (reqs && reqs.length > 0) {
          reqs.forEach(([itemId, count]) => {
            const currentNeed = itemNeedMap.get(itemId) || 0
            itemNeedMap.set(itemId, currentNeed + count)
          })
        }
      }
    }
  })

  return classifyAndSortItems(itemNeedMap)
}

/**
 * 专门针对“仅统计单阶段”的需求计算
 * 不需要考虑之前未收集的阶段，只统计该 stageIndex 本身尚缺少的道具
 */
export const calcSingleStageDemand = (
  group: RelicDataGroup,
  currentProgress: Record<number, number>,
  currentPreProgress: number,
  stageIndex: number
): RelicDemandResult => {
  const itemNeedMap = new Map<number, number>()

  // 1. 阶段前置需求
  if (group.stage_prereqs?.[stageIndex]) {
    if (currentPreProgress < stageIndex) {
      group.stage_prereqs[stageIndex]!.forEach(([itemId, count]) => {
        const currentNeed = itemNeedMap.get(itemId) || 0
        itemNeedMap.set(itemId, currentNeed + count)
      })
    }
  }

  // 2. 该阶段各职业需求
  const reqs = group.stage_reqs[stageIndex]
  if (reqs && reqs.length > 0) {
    group.jobs.forEach(jobId => {
      const currStage = currentProgress[jobId] ?? -1
      // 只要该职业当前还没有到达/完成 stageIndex
      if (currStage < stageIndex) {
        reqs.forEach(([itemId, count]) => {
          const currentNeed = itemNeedMap.get(itemId) || 0
          itemNeedMap.set(itemId, currentNeed + count)
        })
      }
    })
  }

  return classifyAndSortItems(itemNeedMap)
}

/**
 * 计算物品剩余需筹备数量（总需 - 已有，最小为 0）
 */
export const getRemainingCount = (needCount: number, ownedCount: number = 0): number => {
  return Math.max(0, needCount - Math.max(0, ownedCount))
}

/**
 * 扣除已有数量后，重新生成需求结果：
 * - 各物品数量变为剩余需筹备数量，剩余为 0 的物品被移除
 * - 点数道具的点数需求与点数汇总基于剩余数量重新计算
 */
export const applyOwnedToDemand = (
  result: RelicDemandResult,
  ownedMap: Record<number, number> = {}
): RelicDemandResult => {
  const itemNeedMap = new Map<number, number>()
  const allItems = [...result.tomestoneItems, ...result.craftItems, ...result.otherItems]
  allItems.forEach(item => {
    itemNeedMap.set(item.itemId, getRemainingCount(item.needCount, ownedMap[item.itemId]))
  })
  // 复用分类逻辑，保证点数换算规则（兑换比例、向上取整）一致
  return classifyAndSortItems(itemNeedMap)
}
