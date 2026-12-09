import { describe, expect, it } from 'vitest'
import { RelicCloudList } from '@/types/api/nbb-cloud'
import { fixAppConfig } from '@/types/config'
import { fixUserData } from '@/types/user-data'
import { md5 } from '@/utils/md5'
import {
  applyCloudSyncPayload,
  buildCloudSyncPayload,
  calcDisplayLength,
  parseCloudSyncPayload,
} from '../cloud-sync'

describe('cloud-sync', () => {
  it('NBB Cloud 队列类型固定为 19', () => {
    expect(RelicCloudList.RelicHelper).toBe(19)
  })

  it('md5 输出标准大写十六进制结果', () => {
    expect(md5('')).toBe('D41D8CD98F00B204E9800998ECF8427E')
    expect(md5('abc')).toBe('900150983CD24FB0D6963F7D28E17F72')
    expect(md5('123456')).toBe('E10ADC3949BA59ABBE56E057F20F883E')
  })

  it('解析空内容返回 null 载荷', () => {
    const result = parseCloudSyncPayload('')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.payload).toBeNull()
    }
  })

  it('解析损坏 JSON 返回失败而不抛出异常', () => {
    const result = parseCloudSyncPayload('{invalid-json')
    expect(result.ok).toBe(false)
  })

  it('整体打包上传后再解析能完整还原偏好设置与肝武进度', () => {
    const appConfig = fixAppConfig({ theme: 'dark' })
    const userData = fixUserData()
    const firstGroupId = Number(Object.keys(userData.relicProgress)[0])
    const firstJobId = Number(Object.keys(userData.relicProgress[firstGroupId])[0])
    userData.relicProgress[firstGroupId][firstJobId] = 2

    const payload = buildCloudSyncPayload({ appConfig, userData })
    const reparsed = parseCloudSyncPayload(JSON.stringify(payload))

    expect(reparsed.ok).toBe(true)
    if (reparsed.ok && reparsed.payload) {
      expect(reparsed.payload.appConfig.theme).toBe('dark')
      expect(reparsed.payload.userData.relicProgress[firstGroupId][firstJobId]).toBe(2)
    }
  })

  it('下载应用云端数据并正确识别是否存在变更', () => {
    const cloudAppConfig = fixAppConfig({ theme: 'dark' })
    const cloudUserData = fixUserData()
    const firstGroupId = Number(Object.keys(cloudUserData.relicProgress)[0])
    const firstJobId = Number(Object.keys(cloudUserData.relicProgress[firstGroupId])[0])
    cloudUserData.relicProgress[firstGroupId][firstJobId] = 1

    const payload = buildCloudSyncPayload({
      appConfig: cloudAppConfig,
      userData: cloudUserData,
    })

    const localAppConfig = fixAppConfig({ theme: 'light' })
    const localUserData = fixUserData()

    const diffRes = applyCloudSyncPayload(payload, {
      appConfig: localAppConfig,
      userData: localUserData,
    })
    expect(diffRes.changed).toBe(true)
    expect(diffRes.appConfigChanged).toBe(true)
    expect(diffRes.userDataChanged).toBe(true)
    expect(diffRes.appConfig.theme).toBe('dark')
    expect(diffRes.userData.relicProgress[firstGroupId][firstJobId]).toBe(1)

    const sameRes = applyCloudSyncPayload(payload, {
      appConfig: cloudAppConfig,
      userData: cloudUserData,
    })
    expect(sameRes.changed).toBe(false)
  })

  it('按中英折算规则计算显示长度', () => {
    expect(calcDisplayLength('abc')).toBe(3)
    expect(calcDisplayLength('肝武')).toBe(4)
    expect(calcDisplayLength('FF14肝武')).toBe(8)
  })
})
