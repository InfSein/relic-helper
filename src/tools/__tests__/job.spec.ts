import { describe, expect, it } from 'vitest'
import { XivJobs } from '@/assets/data'
import { extractJobTags, getJobInfo, resolveJobIconUrl } from '../job'

describe('job 工具函数', () => {
  it('支持通过职业 ID、英文简称、多语言名称及对象解析职业信息', () => {
    expect(getJobInfo(19)?.job_name_zh).toBe('骑士')
    expect(getJobInfo('19')?.short_name).toBe('PLD')
    expect(getJobInfo('PLD')?.job_id).toBe(19)
    expect(getJobInfo('whm')?.job_name_zh).toBe('白魔法师')
    expect(getJobInfo('  Drg ')?.job_id).toBe(22)
    expect(getJobInfo('龙骑士')?.short_name).toBe('DRG')
    expect(getJobInfo('White Mage')?.job_id).toBe(24)
    expect(getJobInfo('吟遊詩人')?.job_id).toBe(23)
    expect(getJobInfo(XivJobs[28])?.short_name).toBe('SCH')
  })

  it('对无效职业标识返回 undefined', () => {
    expect(getJobInfo(undefined)).toBeUndefined()
    expect(getJobInfo(null)).toBeUndefined()
    expect(getJobInfo('')).toBeUndefined()
    expect(getJobInfo('   ')).toBeUndefined()
    expect(getJobInfo(9999)).toBeUndefined()
    expect(getJobInfo('UNKNOWN')).toBeUndefined()
  })

  it('正确拼接职业图标路径与部署子路径', () => {
    expect(resolveJobIconUrl('/image/game-job/companion/paladin.png', '/')).toBe(
      '/image/game-job/companion/paladin.png',
    )
    expect(resolveJobIconUrl('/image/game-job/companion/paladin.png', '/relic-helper/')).toBe(
      '/relic-helper/image/game-job/companion/paladin.png',
    )
    expect(resolveJobIconUrl('/image/game-job/companion/paladin.png', '/relic-helper')).toBe(
      '/relic-helper/image/game-job/companion/paladin.png',
    )
    expect(resolveJobIconUrl(undefined, '/relic-helper/')).toBe(
      '/relic-helper/image/game-job/companion/none.png',
    )
    expect(resolveJobIconUrl('https://example.com/icon.png', '/relic-helper/')).toBe(
      'https://example.com/icon.png',
    )
  })

  it('能正确从 Markdown 文本和表格中提取 {{job:...}} 标签', () => {
    const markdown = [
      '| 职业 | 原型武器 |',
      '| :--: | :--: |',
      '| {{job:PLD}} | {{item:1670}} |',
      '| {{job:24|imgSize=16|name=白魔}} | {{item:2049}} |',
      '正文中的 {{job:龙骑士|hideName}} 与 {{job: 27 |hideIcon}}',
    ].join('\n')

    expect(extractJobTags(markdown)).toEqual([
      { job: 'PLD', extra: '' },
      { job: '24', extra: 'imgSize=16|name=白魔' },
      { job: '龙骑士', extra: 'hideName' },
      { job: '27', extra: 'hideIcon' },
    ])
  })
})
