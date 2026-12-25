export interface AnchorItemMetric {
  key: string
  /** 锚点目标元素顶部相对滚动容器顶部的偏移量（px） */
  top: number
}

export interface ResolveActiveAnchorOptions {
  items: AnchorItemMetric[]
  /** 滚动容器当前纵向滚动距离 */
  scrollTop: number
  /** 滚动容器可视区域高度 */
  clientHeight: number
  /** 滚动容器可滚动内容总高度 */
  scrollHeight: number
  /** 视为进入阅读区的顶部阈值（px），默认 88 */
  triggerOffset?: number
  /** 顶部/底部边缘判定容差（px），默认 2 */
  edgeTolerance?: number
}

/**
 * 根据滚动容器状态与各锚点元素位置，计算当前应当高亮的锚点 key。
 *
 * 规则：
 * 1. 列表为空时返回 null；
 * 2. 内容不足一屏或位于最顶部时，固定高亮第一项；
 * 3. 滚动到达最底部时，固定高亮最后一项（避免末尾区块较短时永远无法触发高亮）；
 * 4. 其余情况下，取所有已到达或滚过顶部阈值线（top <= triggerOffset）的最后一项，
 *    保证标题滚出视口顶部进入长表格内容时高亮持续保持、不出现空白断档。
 */
export function resolveActiveAnchorKey(options: ResolveActiveAnchorOptions): string | null {
  const {
    items,
    scrollTop,
    clientHeight,
    scrollHeight,
    triggerOffset = 88,
    edgeTolerance = 2,
  } = options

  if (items.length === 0) {
    return null
  }

  const maxScrollTop = scrollHeight - clientHeight
  if (maxScrollTop <= edgeTolerance || scrollTop <= edgeTolerance) {
    return items[0].key
  }

  if (scrollTop >= maxScrollTop - edgeTolerance) {
    return items[items.length - 1].key
  }

  let activeKey = items[0].key
  let bestTop = -Infinity
  for (const item of items) {
    if (item.top <= triggerOffset && item.top >= bestTop) {
      bestTop = item.top
      activeKey = item.key
    }
  }

  return activeKey
}
