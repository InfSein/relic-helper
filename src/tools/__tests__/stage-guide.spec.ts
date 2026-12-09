import { describe, expect, it } from 'vitest'
import type { RelicDataGroup } from '@/assets/data'
import { fixUserData, type UserData } from '@/types/user-data'
import { buildCloudSyncPayload, parseCloudSyncPayload } from '../cloud-sync'
import { fixAppConfig } from '@/types/config'
import {
  applyAutoCollapseForNewlyCollectedStages,
  getCollectedStageIndices,
  isStageAllCollected,
  resolveStageGuideExpanded,
  setStageGuideExpanded,
  syncInitialAutoCollapsedStages,
} from '../stage-guide'

const JOB_A = 101
const JOB_B = 102

const makeGroup = (overrides: Partial<RelicDataGroup> = {}): RelicDataGroup => ({
  id: 5,
  key: 'mdvl',
  rtkey: 'mdvl',
  name_zh: '曼德维尔武器',
  short_zh: '曼武',
  patch: '6.25',
  jobs: [JOB_A, JOB_B],
  stages_zh: ['阶段一', '阶段二', '阶段三'],
  targets: [[1, 2], [3, 4], [5, 6]],
  stage_reqs: [[], [], []],
  stage_prereqs: null,
  ...overrides,
})

describe('stage-guide', () => {
  it('正确判断阶段是否已全收集', () => {
    const group = makeGroup()
    expect(isStageAllCollected(group, undefined, 0)).toBe(false)
    expect(isStageAllCollected(group, {}, 0)).toBe(false)
    expect(isStageAllCollected(group, { [JOB_A]: 0, [JOB_B]: -1 }, 0)).toBe(false)
    expect(isStageAllCollected(group, { [JOB_A]: 0, [JOB_B]: 0 }, 0)).toBe(true)
    expect(isStageAllCollected(group, { [JOB_A]: 2, [JOB_B]: 1 }, 1)).toBe(true)
    expect(isStageAllCollected(group, { [JOB_A]: 2, [JOB_B]: 1 }, 2)).toBe(false)
  })

  it('优先使用已保存的展开/折叠状态，未记录时按未全收集默认展开', () => {
    expect(resolveStageGuideExpanded(undefined, false)).toBe(true)
    expect(resolveStageGuideExpanded(undefined, true)).toBe(false)
    expect(resolveStageGuideExpanded(false, false)).toBe(false)
    expect(resolveStageGuideExpanded(true, true)).toBe(true)
  })

  it('手动切换状态可正确持久化且重复相同值不触发多余变更', () => {
    const map: UserData['stageGuideExpanded'] = {}
    expect(setStageGuideExpanded(map, 5, 1, false)).toBe(true)
    expect(map[5][1]).toBe(false)
    expect(setStageGuideExpanded(map, 5, 1, false)).toBe(false)
    expect(setStageGuideExpanded(map, 5, 1, true)).toBe(true)
    expect(map[5][1]).toBe(true)
  })

  it('首次进入概览页时自动折叠并持久化已全收集阶段，且不覆盖已有用户记录', () => {
    const group = makeGroup()
    const map: UserData['stageGuideExpanded'] = {
      5: {
        // 用户此前手动展开了已全收集的阶段 0
        0: true,
      },
    }
    const progress = { [JOB_A]: 1, [JOB_B]: 1 } // 阶段 0、1 均已全收集，阶段 2 未全收集

    const changed = syncInitialAutoCollapsedStages(
      map,
      group,
      progress,
      stageIndex => stageIndex <= 1,
    )
    expect(changed).toBe(true)
    // 阶段 0 保留用户显式展开记录
    expect(map[5][0]).toBe(true)
    // 阶段 1 原本无记录且已全收集，应自动折叠并持久化
    expect(map[5][1]).toBe(false)
    // 阶段 2 未全收集，不写入记录
    expect(map[5][2]).toBeUndefined()
  })

  it('进度更新导致新达成全收集时自动折叠并持久化，不影响既有手动展开阶段', () => {
    const group = makeGroup()
    const map: UserData['stageGuideExpanded'] = {
      5: {
        // 阶段 0 早已全收集，且用户手动展开
        0: true,
        // 阶段 1 用户此前手动展开
        1: true,
      },
    }
    const prevProgress = { [JOB_A]: 2, [JOB_B]: 0 }
    const prevCollected = getCollectedStageIndices(group, prevProgress)
    expect([...prevCollected]).toEqual([0])

    // JOB_B 一次性推进到阶段 2，导致阶段 1 和阶段 2 新达成全收集
    const nextProgress = { [JOB_A]: 2, [JOB_B]: 2 }
    const changed = applyAutoCollapseForNewlyCollectedStages(
      map,
      group,
      prevCollected,
      nextProgress,
      () => true,
    )

    expect(changed).toBe(true)
    // 阶段 0 原本已全收集，保留用户手动展开状态
    expect(map[5][0]).toBe(true)
    // 阶段 1、2 新达成全收集，自动折叠并持久化
    expect(map[5][1]).toBe(false)
    expect(map[5][2]).toBe(false)
  })

  it('取消勾选使阶段不再全收集时，保留已持久化的折叠状态', () => {
    const group = makeGroup()
    const map: UserData['stageGuideExpanded'] = {
      5: { 0: false },
    }
    const prevCollected = getCollectedStageIndices(group, { [JOB_A]: 0, [JOB_B]: 0 })
    const nextProgress = { [JOB_A]: 0, [JOB_B]: -1 }

    const changed = applyAutoCollapseForNewlyCollectedStages(
      map,
      group,
      prevCollected,
      nextProgress,
      () => true,
    )
    expect(changed).toBe(false)
    expect(map[5][0]).toBe(false)
    expect(resolveStageGuideExpanded(map[5][0], false)).toBe(false)
  })

  it('fixUserData 与云端同步能正确兼容旧数据并保留 stageGuideExpanded', () => {
    // 模拟缺少 stageGuideExpanded 字段的旧存档
    const legacy = fixUserData({} as UserData)
    expect(legacy.stageGuideExpanded[5]).toEqual({})

    // 保存 false 与 true 后经过 fixUserData 与云端序列化还原应完整保留
    legacy.stageGuideExpanded[5][0] = false
    legacy.stageGuideExpanded[5][1] = true
    const fixed = fixUserData(legacy)
    expect(fixed.stageGuideExpanded[5][0]).toBe(false)
    expect(fixed.stageGuideExpanded[5][1]).toBe(true)

    const payload = buildCloudSyncPayload({
      appConfig: fixAppConfig(),
      userData: fixed,
    })
    const parsed = parseCloudSyncPayload(JSON.stringify(payload))
    expect(parsed.ok).toBe(true)
    if (parsed.ok && parsed.payload) {
      expect(parsed.payload.userData.stageGuideExpanded[5][0]).toBe(false)
      expect(parsed.payload.userData.stageGuideExpanded[5][1]).toBe(true)
    }
  })
})
