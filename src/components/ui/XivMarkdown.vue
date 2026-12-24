<script setup lang="ts">
import { computed, onMounted, ref, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
import MarkdownIt from 'markdown-it'
import { getItemInfo } from '@/tools/item'
import { extractJobTags, JOB_TAG_PATTERN } from '@/tools/job'
import ItemSpan from './ItemSpan.vue'
import JobSpan from './JobSpan.vue'
import LocationSpan from './map/LocationSpan.vue'

interface Props {
  content?: string
}
const props = defineProps<Props>()
const router = useRouter()

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true
})

const defaultRender = md.renderer.rules.link_open || function (tokens, idx, options, _env, self) {
  return self.renderToken(tokens, idx, options)
}

md.renderer.rules.link_open = function (tokens, idx, options, env, self) {
  const href = tokens[idx].attrGet('href') || ''
  // 站内路由链接保留当前页跳转，站外链接新开标签页
  if (!href.startsWith('/')) {
    tokens[idx].attrSet('target', '_blank')
    tokens[idx].attrSet('rel', 'noopener noreferrer')
  }
  return defaultRender(tokens, idx, options, env, self)
}

/** 拦截 Markdown 正文中的站内路由链接点击，走前端路由跳转 */
const handleContentClick = (event: MouseEvent) => {
  const target = event.target as HTMLElement | null
  const anchor = target?.closest('a')
  if (!anchor) return
  const href = anchor.getAttribute('href')
  if (!href || !href.startsWith('/') || anchor.getAttribute('target') === '_blank') return
  // 允许用户按住修饰键在新标签页打开
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  router.push(href)
}

const isMounted = ref(false)
const renderCount = ref(0) // 用于强制触发 Teleport 更新
const componentId = Math.random().toString(36).slice(2, 10)

/**
 * 提取所有需要渲染的物品及其占位符 ID
 */
const itemTasks = computed(() => {
  if (!props.content) return []
  const itemRegex = /\{\{item:(\d+)(?:\|([^}]+))?\}\}/g
  const tasks: { id: number; extra: string; uid: string }[] = []
  let match
  let index = 0
  while ((match = itemRegex.exec(props.content)) !== null) {
    tasks.push({
      id: parseInt(match[1]),
      extra: match[2] || '',
      uid: `xiv-md-item-${componentId}-${renderCount.value}-${index++}`
    })
  }
  return tasks
})

/**
 * 提取所有需渲染的地图坐标及占位符 ID
 */
const locTasks = computed(() => {
  if (!props.content) return []
  const locRegex = /\{\{loc:(\d+)\|([\d.-]+)\|([\d.-]+)(?:\|([^}]+))?\}\}/g
  const tasks: { placeId: number; coordinateX: number; coordinateY: number; extra: string; uid: string }[] = []
  let match
  let index = 0
  while ((match = locRegex.exec(props.content)) !== null) {
    tasks.push({
      placeId: parseInt(match[1]),
      coordinateX: parseFloat(match[2]),
      coordinateY: parseFloat(match[3]),
      extra: match[4] || '',
      uid: `xiv-md-loc-${componentId}-${renderCount.value}-${index++}`
    })
  }
  return tasks
})

/**
 * 提取所有需渲染的职业及占位符 ID
 */
const jobTasks = computed(() => {
  if (!props.content) return []
  return extractJobTags(props.content).map((task, index) => ({
    ...task,
    uid: `xiv-md-job-${componentId}-${renderCount.value}-${index}`
  }))
})

/**
 * 将 Markdown 渲染为带占位符的 HTML
 */
const mdHtml = computed(() => {
  if (!props.content) return ''
  let itemIndex = 0
  let locIndex = 0
  let jobIndex = 0

  // 先替换 loc 占位符
  const locReplaceRegex = /\{\{loc:\d+\|[\d.-]+\|[\d.-]+(?:\|[^}]+)?\}\}/g
  let tempContent = props.content.replace(locReplaceRegex, () => {
    const uid = `xiv-md-loc-${componentId}-${renderCount.value}-${locIndex++}`
    return `<span id="${uid}" class="xiv-loc-mount-point"></span>`
  })

  // 再替换 item 占位符
  const itemReplaceRegex = /\{\{item:\d+(?:\|[^}]+)?\}\}/g
  tempContent = tempContent.replace(itemReplaceRegex, () => {
    const uid = `xiv-md-item-${componentId}-${renderCount.value}-${itemIndex++}`
    return `<span id="${uid}" class="xiv-item-mount-point"></span>`
  })

  // 再替换 job 占位符
  const jobReplaceRegex = new RegExp(JOB_TAG_PATTERN.source, 'g')
  tempContent = tempContent.replace(jobReplaceRegex, () => {
    const uid = `xiv-md-job-${componentId}-${renderCount.value}-${jobIndex++}`
    return `<span id="${uid}" class="xiv-job-mount-point"></span>`
  })

  return md.render(tempContent)
})

const parseExtraParams = (extra: string) => {
  const params: any = {}
  if (!extra) return params
  const parts = extra.split('|')
  parts.forEach(p => {
    if (p.includes('=')) {
      const [key, value] = p.split('=')
      if (value === 'true') params[key] = true
      else if (value === 'false') params[key] = false
      else if (!isNaN(Number(value))) params[key] = Number(value)
      else params[key] = value
    } else {
      params[p] = true
    }
  })
  return params
}

onMounted(() => {
  isMounted.value = true
})

// 当内容变化时，增加计数器以更新 ID 并触发 Teleport
watch(() => props.content, () => {
  renderCount.value++
  nextTick(() => {
    isMounted.value = true
  })
})
</script>

<template>
  <div class="xiv-markdown">
    <!-- 整体渲染 HTML，保证表格等标签不被截断 -->
    <div class="md-content" v-html="mdHtml" @click="handleContentClick"></div>

    <!-- 利用 Teleport 将组件传送到指定的占位符中 -->
    <!-- 这样做的好处是组件依然在 Vue 的主渲染树中，可以正常继承 provide/inject（如 useMessage） -->
    <template v-if="isMounted">
      <Teleport v-for="task in itemTasks" :key="task.uid" :to="`#${task.uid}`">
        <ItemSpan
          inline
          v-bind="parseExtraParams(task.extra)"
          :item-info="getItemInfo(task.id)"
        />
      </Teleport>
      <Teleport v-for="task in locTasks" :key="task.uid" :to="`#${task.uid}`">
        <LocationSpan
          inline
          :place-id="task.placeId"
          :coordinate-x="task.coordinateX"
          :coordinate-y="task.coordinateY"
          v-bind="parseExtraParams(task.extra)"
        />
      </Teleport>
      <Teleport v-for="task in jobTasks" :key="task.uid" :to="`#${task.uid}`">
        <JobSpan
          inline
          v-bind="parseExtraParams(task.extra)"
          :job="task.job"
        />
      </Teleport>
    </template>
  </div>
</template>

<style scoped>
.xiv-markdown {
  line-height: 1.8;
  word-break: break-all;
}

.xiv-markdown :deep(p) {
  margin-bottom: 0.8em;
}

/* 基础间距优化 */
.xiv-markdown :deep(h1),
.xiv-markdown :deep(h2),
.xiv-markdown :deep(h3),
.xiv-markdown :deep(h4) {
  margin-top: 1.2em;
  margin-bottom: 0.6em;
  font-weight: bold;
}

.xiv-markdown :deep(ul), .xiv-markdown :deep(ol) {
  padding-left: 1.5em;
  margin-bottom: 0.8em;
}

.xiv-markdown :deep(ul) {
  list-style-type: disc;
}

.xiv-markdown :deep(ol) {
  list-style-type: decimal;
}

/* 引用提示块样式 */
.xiv-markdown :deep(blockquote) {
  margin: 0.8em 0;
  padding: 0.6em 1em;
  border-left: 3px solid var(--app-color-primary);
  background-color: var(--app-color-background-embedded);
  border-radius: 0 4px 4px 0;
}

.xiv-markdown :deep(blockquote > p:last-child) {
  margin-bottom: 0;
}

/* 折叠详情块样式（用于收起较长的对照表与清单） */
.xiv-markdown :deep(details) {
  margin: 0.8em 0;
  border: 1px solid var(--app-color-border);
  border-radius: 6px;
  background-color: var(--app-color-background-embedded);
  padding: 0.5em 0.9em;
}

.xiv-markdown :deep(details > summary) {
  cursor: pointer;
  font-weight: bold;
  user-select: none;
  list-style: disclosure-closed;
}

.xiv-markdown :deep(details[open] > summary) {
  list-style: disclosure-open;
  margin-bottom: 0.6em;
  padding-bottom: 0.4em;
  border-bottom: 1px solid var(--app-color-border);
}

.xiv-markdown :deep(details > :last-child) {
  margin-bottom: 0;
}

/* 行内代码与分隔线样式 */
.xiv-markdown :deep(code) {
  padding: 0.1em 0.35em;
  border-radius: 4px;
  background-color: var(--app-color-background-hover);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.9em;
}

.xiv-markdown :deep(hr) {
  border: none;
  border-top: 1px solid var(--app-color-border);
  margin: 1em 0;
}

/* 表格样式支持 */
.xiv-markdown :deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin-bottom: 1em;
}

.xiv-markdown :deep(th), .xiv-markdown :deep(td) {
  border: 1px solid var(--app-color-border);
  padding: 8px;
  text-align: left;
}

.xiv-markdown :deep(th) {
  font-weight: bold;
  background-color: var(--app-color-background-hover);
}

/* base.css 全局 font-weight: normal 覆盖了 strong/b 的默认 bold，在此恢复 */
.xiv-markdown :deep(strong),
.xiv-markdown :deep(b) {
  font-weight: bold;
}

.xiv-item-mount-point {
  display: inline-flex;
  vertical-align: middle;
}

.xiv-loc-mount-point {
  display: inline-flex;
  vertical-align: middle;
}

.xiv-job-mount-point {
  display: inline-flex;
  vertical-align: middle;
}
</style>
