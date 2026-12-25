import { describe, expect, it } from 'vitest'
import { resolveActiveAnchorKey } from '../scroll-spy'

describe('resolveActiveAnchorKey', () => {
  const sampleItems = [
    { key: 'summary', top: 32 },
    { key: 'relic_weapon', top: 420 },
    { key: 'anima_weapon', top: 960 },
    { key: 'phantom_weapon', top: 1520 },
  ]

  it('空列表时返回 null', () => {
    expect(resolveActiveAnchorKey({
      items: [],
      scrollTop: 0,
      clientHeight: 800,
      scrollHeight: 2000,
    })).toBeNull()
  })

  it('内容不足一屏（不可滚动）时返回第一项', () => {
    expect(resolveActiveAnchorKey({
      items: sampleItems,
      scrollTop: 0,
      clientHeight: 900,
      scrollHeight: 860,
    })).toBe('summary')
  })

  it('位于页面顶部时返回第一项', () => {
    expect(resolveActiveAnchorKey({
      items: sampleItems,
      scrollTop: 0,
      clientHeight: 800,
      scrollHeight: 2200,
    })).toBe('summary')
  })

  it('标题滚出顶部进入长内容间隙时仍持续高亮当前章节', () => {
    expect(resolveActiveAnchorKey({
      items: [
        { key: 'summary', top: -620 },
        { key: 'relic_weapon', top: -240 },
        { key: 'anima_weapon', top: 310 },
        { key: 'phantom_weapon', top: 880 },
      ],
      scrollTop: 650,
      clientHeight: 800,
      scrollHeight: 2200,
    })).toBe('relic_weapon')
  })

  it('下一章节标题进入顶部阈值线内时切换到该章节', () => {
    expect(resolveActiveAnchorKey({
      items: [
        { key: 'summary', top: -900 },
        { key: 'relic_weapon', top: -520 },
        { key: 'anima_weapon', top: 64 },
        { key: 'phantom_weapon', top: 620 },
      ],
      scrollTop: 920,
      clientHeight: 800,
      scrollHeight: 2200,
      triggerOffset: 88,
    })).toBe('anima_weapon')
  })

  it('滚动到页面最底部时即使末尾章节标题高于阈值也高亮最后一项', () => {
    expect(resolveActiveAnchorKey({
      items: [
        { key: 'summary', top: -1368 },
        { key: 'relic_weapon', top: -980 },
        { key: 'anima_weapon', top: -440 },
        { key: 'phantom_weapon', top: 260 },
      ],
      scrollTop: 1400,
      clientHeight: 800,
      scrollHeight: 2200,
      triggerOffset: 88,
    })).toBe('phantom_weapon')
  })

  it('所有锚点都在阈值下方时兜底高亮第一项', () => {
    expect(resolveActiveAnchorKey({
      items: [
        { key: 'summary', top: 120 },
        { key: 'relic_weapon', top: 520 },
      ],
      scrollTop: 20,
      clientHeight: 800,
      scrollHeight: 2200,
      triggerOffset: 88,
    })).toBe('summary')
  })
})
