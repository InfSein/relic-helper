import { XivJobs, type XivJob } from '@/assets/data'

const FALLBACK_JOB_ICON_PATH = '/image/game-job/companion/none.png'

/** 匹配 Markdown 中 {{job:标识}} 或 {{job:标识|参数1|参数2=值}} 的正则 */
export const JOB_TAG_PATTERN = /\{\{job:([^|}\r\n]+)(?:\|([^}\r\n]+))?\}\}/g

export interface JobTagMatch {
  job: string
  extra: string
}

// 预建索引以支持按英文简称与多语言名称 O(1) 查找
const jobByShortName = new Map<string, XivJob>()
const jobByNameZh = new Map<string, XivJob>()
const jobByNameEn = new Map<string, XivJob>()
const jobByNameJa = new Map<string, XivJob>()

for (const jobInfo of Object.values(XivJobs)) {
  jobByShortName.set(jobInfo.short_name.toUpperCase(), jobInfo)
  jobByNameZh.set(jobInfo.job_name_zh, jobInfo)
  jobByNameEn.set(jobInfo.job_name_en.toLowerCase(), jobInfo)
  jobByNameJa.set(jobInfo.job_name_ja, jobInfo)
}

/**
 * 根据职业 ID、英文简称（如 PLD）、职业名称或 XivJob 对象解析职业信息
 */
export const getJobInfo = (
  job: number | string | XivJob | null | undefined,
): XivJob | undefined => {
  if (job === null || job === undefined) {
    return undefined
  }
  if (typeof job === 'object') {
    return typeof job.job_id === 'number' ? (XivJobs[job.job_id] ?? job) : undefined
  }
  if (typeof job === 'number') {
    return XivJobs[job]
  }

  const trimmed = job.trim()
  if (!trimmed) {
    return undefined
  }
  if (/^\d+$/.test(trimmed)) {
    return XivJobs[Number(trimmed)]
  }

  return (
    jobByShortName.get(trimmed.toUpperCase())
    ?? jobByNameZh.get(trimmed)
    ?? jobByNameEn.get(trimmed.toLowerCase())
    ?? jobByNameJa.get(trimmed)
  )
}

/**
 * 解析职业图标路径，自动适配部署子路径（如 GitHub Pages 的 BASE_URL）
 */
export const resolveJobIconUrl = (
  iconUrl?: string,
  baseUrl: string = import.meta.env.BASE_URL || '/',
): string => {
  const target = iconUrl?.trim() || FALLBACK_JOB_ICON_PATH
  if (/^https?:\/\//i.test(target)) {
    return target
  }
  if (target.startsWith('/')) {
    const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
    return `${normalizedBase}${target.slice(1)}`
  }
  return target
}

/**
 * 从 Markdown 文本中按顺序提取所有 {{job:...}} 标签
 */
export const extractJobTags = (content: string): JobTagMatch[] => {
  if (!content) return []
  const regex = new RegExp(JOB_TAG_PATTERN.source, 'g')
  const matches: JobTagMatch[] = []
  let match: RegExpExecArray | null
  while ((match = regex.exec(content)) !== null) {
    matches.push({
      job: match[1].trim(),
      extra: match[2] || '',
    })
  }
  return matches
}
