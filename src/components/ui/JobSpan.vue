<script setup lang="ts">
import XivFARImage from './XivFARImage.vue'
import type { XivJob } from '@/assets/data'
import { getJobInfo, resolveJobIconUrl } from '@/tools/job'

interface JobSpanProps {
  /** 职业 ID、英文简称（如 PLD）、职业名，或 XivJob 对象 */
  job: number | string | XivJob
  /** 自定义显示名称（默认显示职业中文名） */
  name?: string
  /** 图标尺寸（px），默认 14 */
  imgSize?: number
  /** 隐藏职业图标 */
  hideIcon?: boolean
  /** 隐藏职业名称 */
  hideName?: boolean
  /** 行内模式（用于 Markdown 正文及表格） */
  inline?: boolean
  /** 容器额外行内样式 */
  containerStyle?: string
}
const props = defineProps<JobSpanProps>()

const jobInfo = computed(() => getJobInfo(props.job))

watch(
  [() => props.job, jobInfo],
  ([rawJob, resolved]) => {
    if (!resolved) {
      console.warn('[JobSpan] 未找到对应的职业信息:', rawJob)
    }
  },
  { immediate: true },
)

const displayName = computed(() => {
  if (props.name) return props.name
  if (jobInfo.value) return jobInfo.value.job_name_zh
  const rawLabel = typeof props.job === 'object' ? (props.job?.job_id ?? '') : props.job
  return `未知职业(${rawLabel})`
})

const iconUrl = computed(() => resolveJobIconUrl(jobInfo.value?.job_icon_url))
</script>

<template>
  <span v-if="inline" class="container-inline" :style="containerStyle">
    <template v-if="!jobInfo">
      <span class="job-name">{{ displayName }}</span>
    </template>
    <template v-else>
      <XivFARImage
        v-show="!hideIcon"
        class="select-none"
        :size="imgSize ?? 14"
        :src="iconUrl"
        :alt="displayName[0] || '?'"
        :title="hideName ? displayName : undefined"
      />
      <span v-show="!hideName" class="job-name">
        {{ hideName ? '' : displayName }}
      </span>
    </template>
  </span>
  <div v-else class="container" :style="containerStyle">
    <template v-if="!jobInfo">
      <span class="job-name">{{ displayName }}</span>
    </template>
    <template v-else>
      <XivFARImage
        v-show="!hideIcon"
        class="select-none"
        :size="imgSize ?? 14"
        :src="iconUrl"
        :alt="displayName[0] || '?'"
        :title="hideName ? displayName : undefined"
      />
      <span v-show="!hideName" class="job-name">
        {{ hideName ? '' : displayName }}
      </span>
    </template>
  </div>
</template>

<style scoped>
.container {
  display: flex;
  align-items: center;
  gap: 3px;
}

.container-inline {
  display: inline-flex;
  align-items: center;
  vertical-align: text-bottom;
  line-height: normal;
  gap: 3px;
  position: relative;
  top: 3px;
  border: 1px solid transparent;
  border-radius: 4px;
  padding: 1px 4px;
}

.job-name {
  white-space: nowrap;
}
</style>
