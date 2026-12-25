import { describe, expect, it } from 'vitest'
import { XivUnpackedNpcs } from '@/assets/data'
import { getItemInfo } from '../item'
import { XivMaps, calculateMapScale, parseUnpackedMapData } from '../map'

describe('新解包数据解析', () => {
  it('解析装备物理自动攻击 (aa)、装备等级与商店购买信息', () => {
    const weapon = getItemInfo(1675) // 无锋剑柯塔纳
    expect(weapon.valid).toBe(true)
    expect(weapon.equipLevel).toBe(50)
    expect(weapon.autoAttack).toEqual([46.4, 0])
    expect(weapon.gilShopInfo).toMatchObject({
      receiveCount: 1,
      costId: 1,
      costCount: 700,
    })
  })

  it('解析带 NPC 信息的金币商店道具与 NPC 坐标', () => {
    const water = getItemInfo(4751) // 矿泉水
    expect(water.gilShopInfo?.npc).toBeGreaterThan(0)
    const npc = XivUnpackedNpcs[water.gilShopInfo!.npc!]
    expect(npc).toBeDefined()
    expect(npc.name[2]).toBeTruthy()
    expect(XivMaps[npc.place]).toBeDefined()
    expect(npc.coords.x).toBeGreaterThan(0)
    expect(npc.coords.y).toBeGreaterThan(0)
  })

  it('解析兑换信息及其 NPC 位置（含 tradeAlter 链与静态常驻 NPC）', () => {
    const core = getItemInfo(9539) // 大炎兽核心
    expect(core.tradeInfo?.costId).toBe(20)
    expect(core.tradeInfo?.npc).toBe(1002387)
    expect(XivUnpackedNpcs[core.tradeInfo!.npc!]?.name[2]).toBe('黑涡团补给负责人')
    expect(core.tradeInfo?.tradeAlter?.costId).toBe(21)
    expect(core.tradeInfo?.tradeAlter?.npc).toBe(1002393)

    const ecliptic = getItemInfo(50977) // 朔月矿石（尔密娜：不在 Level.csv 的常驻商店 NPC）
    expect(ecliptic.tradeInfo?.costId).toBe(48)
    expect(ecliptic.tradeInfo?.npc).toBe(1053904)
    const ermina = XivUnpackedNpcs[ecliptic.tradeInfo!.npc!]
    expect(ermina?.name[2]).toBe('尔密娜')
    expect(ermina?.place).toBe(4757)
    expect(XivMaps[4757]?.size_factor).toBe(400)
  })

  it('自定义保留地图（如 4504 图莱尤拉）与缩放系数已完整导出', () => {
    expect(XivMaps[4504]).toBeDefined()
    expect(XivMaps[4504].name_zh).toBe('图莱尤拉')
    expect(XivMaps[4504].size_factor).toBe(180)
  })

  it('解析配方顺序号 (recipeOrder)', () => {
    const leather = getItemInfo(5284) // 毒蜥蜴革
    expect(leather.craftInfo?.recipeId).toBeGreaterThan(0)
    expect(typeof leather.craftInfo?.recipeOrder).toBe('number')
  })

  it('解析采集信息（支持 territory 缺失时回退 place 与垂钓 type=5）', () => {
    const wheat = getItemInfo(4824) // 小麦（territory=134, place=30）
    expect(wheat.gatherInfo).toBeDefined()
    expect(wheat.gatherInfo?.placeID).toBe(30)
    expect(wheat.gatherInfo?.jobId).toBe(17)

    const shark = getItemInfo(4893) // 锤头鲨（type=5 垂钓）
    expect(shark.gatherInfo).toBeDefined()
    expect(shark.gatherInfo?.jobId).toBe(18)
    expect(shark.gatherInfo?.gntype_zh).toBe('垂钓')
    expect(shark.isFishingItem).toBe(true)
  })

  it('按 sizeFactor 计算地图坐标缩放比例', () => {
    expect(calculateMapScale(205, 100)).toBeCloseTo(5, 5)
    expect(calculateMapScale(205, 200)).toBeCloseTo(10, 5)
    expect(calculateMapScale(205, 400)).toBeCloseTo(20, 5)
    expect(calculateMapScale(205, 0)).toBeCloseTo(5, 5)

    const parsed = parseUnpackedMapData({
      29: {
        regionId: 22,
        zoneId: 500,
        placeId: 29,
        weatherRate: 15,
        mapId: 12,
        mapSrc: 's1t2',
        sizeFactor: 200,
        aetherytes: [{ placeId: 29, x: 9.61, y: 11.24 }],
      },
      30: {
        regionId: 22,
        zoneId: 501,
        placeId: 30,
        weatherRate: 3,
        mapId: 19,
        mapSrc: 's1f1',
        aetherytes: [],
      },
    })
    expect(parsed[29].size_factor).toBe(200)
    expect(parsed[30].size_factor).toBe(100)
  })
})
