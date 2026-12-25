<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { useThemeVars } from 'naive-ui'
import { resolveActiveAnchorKey, type AnchorItemMetric } from '@/tools/scroll-spy'

export interface PageAnchorItem {
  key: string
  title: string
}

interface PageAnchorProps {
  items: PageAnchorItem[]
  /** 实际发生滚动的容器选择器 */
  scrollContainer: string
  /** 视为进入阅读区的顶部阈值（px），默认 88 */
  triggerOffset?: number
}

const props = withDefaults(defineProps<PageAnchorProps>(), {
  triggerOffset: 88,
})

const themeVars = useThemeVars()

const navRef = ref<HTMLElement | null>(null)
const linkElMap = new Map<string, HTMLAnchorElement>()
const activeKey = ref<string | null>(props.items[0]?.key ?? null)
const indicatorReady = ref(false)
const indicatorStyle = ref({
  top: 0,
  height: 0,
  bgWidth: 0,
})

let scrollContainerEl: HTMLElement | null = null
let resizeObserver: ResizeObserver | null = null
let rafId: number | null = null
let programmaticScrollTimer: ReturnType<typeof setTimeout> | null = null
let isProgrammaticScrolling = false
let isDisposed = false

const cssVars = computed(() => ({
  '--page-anchor-rail-color': themeVars.value.railColor,
  '--page-anchor-primary': themeVars.value.primaryColor,
  '--page-anchor-primary-hover': themeVars.value.primaryColorHover,
  '--page-anchor-primary-pressed': themeVars.value.primaryColorPressed,
  '--page-anchor-text': themeVars.value.textColor2,
  '--page-anchor-bezier': themeVars.value.cubicBezierEaseInOut,
}))

const setLinkRef = (key: string, el: Element | ComponentPublicInstance | null) => {
  if (el instanceof HTMLAnchorElement) {
    linkElMap.set(key, el)
  } else {
    linkElMap.delete(key)
  }
}

/** 释放点击跳转产生的滚动锁定，恢复滚动追踪 */
const releaseProgrammaticLock = () => {
  isProgrammaticScrolling = false
  if (programmaticScrollTimer !== null) {
    clearTimeout(programmaticScrollTimer)
    programmaticScrollTimer = null
  }
}

/** 同步左侧高亮竖条与胶囊背景的位置 */
const updateIndicator = (animate = true) => {
  const navEl = navRef.value
  const currentKey = activeKey.value
  if (!navEl || !currentKey) {
    indicatorStyle.value = { top: 0, height: 0, bgWidth: 0 }
    return
  }

  const linkEl = linkElMap.get(currentKey)
  if (!linkEl) return

  const navRect = navEl.getBoundingClientRect()
  const linkRect = linkEl.getBoundingClientRect()
  if (!animate) {
    indicatorReady.value = false
  }
  indicatorStyle.value = {
    top: linkRect.top - navRect.top,
    height: linkEl.offsetHeight,
    bgWidth: Math.max(0, linkRect.left - navRect.left + linkEl.offsetWidth - 2),
  }
  if (!animate) {
    requestAnimationFrame(() => {
      if (!isDisposed) {
        indicatorReady.value = true
      }
    })
  }
}

/** 根据滚动容器当前位置计算应激活的书签项 */
const syncActiveAnchor = (animate = true) => {
  if (!scrollContainerEl) return

  const containerTop = scrollContainerEl.getBoundingClientRect().top
  const metrics: AnchorItemMetric[] = []

  for (const item of props.items) {
    const targetEl = document.getElementById(item.key)
    if (!targetEl) continue
    metrics.push({
      key: item.key,
      top: targetEl.getBoundingClientRect().top - containerTop,
    })
  }

  const nextKey = resolveActiveAnchorKey({
    items: metrics,
    scrollTop: scrollContainerEl.scrollTop,
    clientHeight: scrollContainerEl.clientHeight,
    scrollHeight: scrollContainerEl.scrollHeight,
    triggerOffset: props.triggerOffset,
  })

  if (nextKey !== activeKey.value) {
    activeKey.value = nextKey
  }
  updateIndicator(animate)
}

const handleScroll = () => {
  if (isProgrammaticScrolling) return
  if (rafId !== null) return
  rafId = requestAnimationFrame(() => {
    rafId = null
    if (!isDisposed) {
      syncActiveAnchor(true)
    }
  })
}

const handleScrollEnd = () => {
  releaseProgrammaticLock()
}

const handleUserScrollIntent = () => {
  if (isProgrammaticScrolling) {
    releaseProgrammaticLock()
  }
}

const handleKeyDown = (event: KeyboardEvent) => {
  if (!isProgrammaticScrolling) return
  if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) {
    releaseProgrammaticLock()
  }
}

const handleSelect = (key: string) => {
  const targetEl = document.getElementById(key)
  if (!targetEl) {
    console.warn(`[PageAnchor] 未找到对应的锚点元素: #${key}`)
    return
  }

  // 点击跳转期间锁定高亮，避免平滑滚动经过中间区块时指示条闪烁，
  // 同时防止底部短区块因无法滚到容器顶端而跳回其他项
  releaseProgrammaticLock()
  isProgrammaticScrolling = true
  activeKey.value = key
  updateIndicator(true)

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  targetEl.scrollIntoView({
    behavior: prefersReducedMotion ? 'auto' : 'smooth',
    block: 'start',
  })
  // 配合目标标题的 tabindex="-1"，让键盘/辅助技术焦点同步到跳转目标且不打断平滑滚动
  targetEl.focus({ preventScroll: true })

  if (window.location.hash !== `#${key}`) {
    window.history.replaceState(null, '', `#${key}`)
  }

  // 兜底定时器：防止不支持 scrollend 或目标已在位未触发滚动时一直处于锁定状态
  programmaticScrollTimer = setTimeout(() => {
    releaseProgrammaticLock()
  }, prefersReducedMotion ? 100 : 800)
}

watch(
  () => props.items,
  async () => {
    await nextTick()
    syncActiveAnchor(false)
  },
  { deep: true },
)

onMounted(async () => {
  await nextTick()
  const container = document.querySelector(props.scrollContainer)
  if (!(container instanceof HTMLElement)) {
    console.warn(`[PageAnchor] 未找到滚动容器: ${props.scrollContainer}`)
    updateIndicator(false)
    return
  }

  scrollContainerEl = container
  scrollContainerEl.addEventListener('scroll', handleScroll, { passive: true })
  scrollContainerEl.addEventListener('scrollend', handleScrollEnd, { passive: true })
  scrollContainerEl.addEventListener('wheel', handleUserScrollIntent, { passive: true })
  scrollContainerEl.addEventListener('touchstart', handleUserScrollIntent, { passive: true })
  window.addEventListener('keydown', handleKeyDown, { passive: true })

  // 监听滚动容器与内容区域尺寸变化（如折叠/展开表格、窗口缩放），及时校准进度与滑块
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (!isProgrammaticScrolling) {
        syncActiveAnchor(false)
      } else {
        updateIndicator(false)
      }
    })
    resizeObserver.observe(scrollContainerEl)
    if (scrollContainerEl.firstElementChild) {
      resizeObserver.observe(scrollContainerEl.firstElementChild)
    }
  }

  // 处理 URL 初始 hash，否则根据当前滚动位置初始化高亮
  const initialHashKey = window.location.hash.replace(/^#/, '')
  const matchedInitial = props.items.some(item => item.key === initialHashKey)
  if (matchedInitial) {
    const targetEl = document.getElementById(initialHashKey)
    if (targetEl) {
      activeKey.value = initialHashKey
      targetEl.scrollIntoView({ behavior: 'auto', block: 'start' })
      updateIndicator(false)
    } else {
      syncActiveAnchor(false)
    }
  } else {
    syncActiveAnchor(false)
  }

  // 自定义字体加载完成后重新校准一次指示条高度和偏移
  document.fonts?.ready.then(() => {
    if (!isDisposed) {
      updateIndicator(false)
    }
  })
})

onBeforeUnmount(() => {
  isDisposed = true
  releaseProgrammaticLock()
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  if (scrollContainerEl) {
    scrollContainerEl.removeEventListener('scroll', handleScroll)
    scrollContainerEl.removeEventListener('scrollend', handleScrollEnd)
    scrollContainerEl.removeEventListener('wheel', handleUserScrollIntent)
    scrollContainerEl.removeEventListener('touchstart', handleUserScrollIntent)
    scrollContainerEl = null
  }
  window.removeEventListener('keydown', handleKeyDown)
  resizeObserver?.disconnect()
  resizeObserver = null
  linkElMap.clear()
})
</script>

<template>
  <nav
    ref="navRef"
    class="page-anchor"
    :class="{ 'page-anchor--animated': indicatorReady }"
    :style="cssVars"
    aria-label="页面目录"
  >
    <div
      class="page-anchor__background"
      :style="{
        top: `${indicatorStyle.top}px`,
        height: `${indicatorStyle.height}px`,
        maxWidth: activeKey ? `${indicatorStyle.bgWidth}px` : '0px',
      }"
      aria-hidden="true"
    />
    <div class="page-anchor__rail" aria-hidden="true">
      <div
        class="page-anchor__rail-bar"
        :class="{ 'page-anchor__rail-bar--active': activeKey !== null }"
        :style="{
          top: `${indicatorStyle.top}px`,
          height: `${indicatorStyle.height}px`,
        }"
      />
    </div>
    <div
      v-for="item in items"
      :key="item.key"
      class="page-anchor__link"
      :class="{ 'page-anchor__link--active': activeKey === item.key }"
    >
      <a
        :ref="(el) => setLinkRef(item.key, el)"
        :href="`#${item.key}`"
        :title="item.title"
        :aria-current="activeKey === item.key ? 'true' : 'false'"
        class="page-anchor__title"
        @click.prevent="handleSelect(item.key)"
      >
        {{ item.title }}
      </a>
    </div>
  </nav>
</template>

<style scoped>
.page-anchor {
  position: relative;
  padding-left: 4px;
}

.page-anchor__background {
  position: absolute;
  left: 2px;
  width: calc(100% - 2px);
  border-top-right-radius: 10.5px;
  border-bottom-right-radius: 10.5px;
  background-color: color-mix(in srgb, var(--page-anchor-primary) 15%, transparent);
  pointer-events: none;
}

.page-anchor__rail {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
  border-radius: 2px;
  overflow: hidden;
  background-color: var(--page-anchor-rail-color);
  transition: background-color 0.3s var(--page-anchor-bezier);
}

.page-anchor__rail-bar {
  position: absolute;
  left: 0;
  width: 4px;
  background-color: transparent;
}

.page-anchor__rail-bar--active {
  background-color: var(--page-anchor-primary);
}

.page-anchor--animated .page-anchor__background {
  transition:
    top 0.15s var(--page-anchor-bezier),
    height 0.15s var(--page-anchor-bezier),
    max-width 0.15s var(--page-anchor-bezier),
    background-color 0.3s var(--page-anchor-bezier);
}

.page-anchor--animated .page-anchor__rail-bar {
  transition:
    top 0.15s var(--page-anchor-bezier),
    height 0.15s var(--page-anchor-bezier),
    background-color 0.3s var(--page-anchor-bezier);
}

.page-anchor__link {
  position: relative;
  padding: 0 0 0 16px;
  line-height: 1.5;
  font-size: 13px;
  min-height: 1.5em;
  display: flex;
  flex-direction: column;
}

.page-anchor__link + .page-anchor__link {
  margin-top: 0.5em;
}

.page-anchor__title {
  outline: none;
  align-self: flex-start;
  max-width: 100%;
  text-decoration: none;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  cursor: pointer;
  display: inline-block;
  padding-right: 16px;
  color: var(--page-anchor-text);
  transition: color 0.3s var(--page-anchor-bezier);
}

.page-anchor__title:hover,
.page-anchor__title:focus-visible {
  color: var(--page-anchor-primary-hover);
}

.page-anchor__title:active {
  color: var(--page-anchor-primary-pressed);
}

.page-anchor__link--active > .page-anchor__title {
  color: var(--page-anchor-primary);
  font-weight: 500;
}
</style>
