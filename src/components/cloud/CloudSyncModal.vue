<script setup lang="ts">
import {
  CloudDoneOutlined,
  CloudDownloadOutlined,
  CloudOffOutlined,
  CloudOutlined,
  CloudSyncOutlined,
  CloudUploadOutlined,
} from '@vicons/material'
import MyModal from '@/components/ui/MyModal.vue'
import { useStore } from '@/stores'
import { useNbbCloud } from '@/composables/useNbbCloud'
import {
  applyCloudSyncPayload,
  buildCloudSyncPayload,
  parseCloudSyncPayload,
} from '@/tools/cloud-sync'
import {
  RelicCloudList,
  type RelicCloudSyncPayload,
} from '@/types/api/nbb-cloud'
import { useDialog } from '@/utils/dialog'

const store = useStore()
const message = useMessage()
const { alertInfo, alertError, confirm } = useDialog()
const { getListBatch, addList, editList, resolveListTitle } = useNbbCloud()

const showModal = defineModel<boolean>('show', { required: true })

interface CloudSyncState {
  loadSucceed: boolean
  loadError: string
  recordId: number
  lastUpdate: number
  payload: RelicCloudSyncPayload | null
}

const cloudState = ref<CloudSyncState>({
  loadSucceed: false,
  loadError: '',
  recordId: 0,
  lastUpdate: 0,
  payload: null,
})

const loading = ref(false)
const syncing = ref(false)

const statusIcon = computed(() => {
  if (loading.value) return CloudOutlined
  if (!cloudState.value.loadSucceed) return CloudOffOutlined
  if (cloudState.value.lastUpdate) return CloudDoneOutlined
  return CloudOutlined
})

const statusText = computed(() => {
  if (loading.value) return '正在读取云端状态...'
  if (!cloudState.value.loadSucceed) return '云端状态加载失败'
  if (cloudState.value.lastUpdate) {
    return `上次同步：${new Date(cloudState.value.lastUpdate).toLocaleString()}`
  }
  return '云端暂无存档记录'
})

/** 从 NBB Cloud 队列 type = 19 拉取当前云端记录 */
const loadCloudData = async () => {
  loading.value = true
  try {
    const response = await getListBatch([RelicCloudList.RelicHelper])
    if (response.errno) {
      cloudState.value = {
        loadSucceed: false,
        loadError: response.errmsg || '云端数据加载失败',
        recordId: 0,
        lastUpdate: 0,
        payload: null,
      }
      return
    }

    const record = response.data?.[RelicCloudList.RelicHelper]
    if (!record) {
      cloudState.value = {
        loadSucceed: true,
        loadError: '',
        recordId: 0,
        lastUpdate: 0,
        payload: null,
      }
      return
    }

    const parsed = parseCloudSyncPayload(record.content)
    if (!parsed.ok) {
      console.error('[CloudSync] 解析云端载荷失败:', parsed.error)
      cloudState.value = {
        loadSucceed: false,
        loadError: parsed.error,
        recordId: record.id,
        lastUpdate: 0,
        payload: null,
      }
      return
    }

    const { uploadTime } = resolveListTitle(record.desc)
    cloudState.value = {
      loadSucceed: true,
      loadError: '',
      recordId: record.id,
      lastUpdate: parsed.payload ? uploadTime : 0,
      payload: parsed.payload,
    }
  } finally {
    loading.value = false
  }
}

const handleUpload = async () => {
  if (syncing.value) return
  syncing.value = true
  try {
    if (!cloudState.value.loadSucceed) {
      await alertError('同步无法进行，因为云端数据加载失败。\n请考虑刷新页面以重试。')
      return
    }

    if (!await confirm('确定要将本地数据上传到云端吗?\n这将覆盖云端的现有数据。')) {
      return
    }

    const payload = buildCloudSyncPayload({
      appConfig: store.appConfig,
      userData: store.userData,
    })
    const content = JSON.stringify(payload)

    const response = cloudState.value.recordId
      ? await editList(cloudState.value.recordId, content)
      : await addList(RelicCloudList.RelicHelper, content)

    if (response.errno) {
      await alertError(`同步失败：${response.errmsg}`)
    } else {
      message.success('同步成功！')
    }

    await loadCloudData()
  } catch (err: unknown) {
    console.error('[CloudSync] 上传失败:\n', err)
    const errMsg = err instanceof Error ? err.message : String(err)
    await alertError(`上传失败：${errMsg}`)
  } finally {
    syncing.value = false
  }
}

const handleDownload = async () => {
  if (syncing.value) return
  syncing.value = true
  try {
    if (!cloudState.value.loadSucceed) {
      await alertError('同步无法进行，因为云端数据加载失败。\n请考虑刷新页面以重试。')
      return
    }

    if (!cloudState.value.payload) {
      await alertError('同步无法进行，因为云端还没有上传过数据。\n请先上传数据。')
      return
    }

    if (!await confirm('确定要将云端数据下载到本地吗?\n这将覆盖本地的现有数据。')) {
      return
    }

    const result = applyCloudSyncPayload(
      cloudState.value.payload,
      {
        appConfig: store.appConfig,
        userData: store.userData,
      },
    )

    if (result.appConfigChanged) {
      store.setAppConfig(result.appConfig)
    }
    if (result.userDataChanged) {
      store.setUserData(result.userData)
    }

    if (result.changed) {
      await alertInfo('同步成功！\n页面将重载以应用更改。')
      setTimeout(() => {
        location.reload()
      }, 500)
    } else {
      message.success('本地数据与云端一致')
    }
  } catch (err: unknown) {
    console.error('[CloudSync] 下载失败:\n', err)
    const errMsg = err instanceof Error ? err.message : String(err)
    await alertError(`下载失败：${errMsg}`)
  } finally {
    syncing.value = false
  }
}
</script>

<template>
  <MyModal
    v-model:show="showModal"
    :icon="CloudSyncOutlined"
    title="云端数据同步"
    max-width="480px"
    @on-load="loadCloudData"
  >
    <n-spin :show="loading || syncing">
      <div class="sync-modal-body">
        <n-alert
          v-if="!loading && !cloudState.loadSucceed && cloudState.loadError"
          type="error"
          :show-icon="true"
        >
          {{ cloudState.loadError }}
        </n-alert>

        <!-- 云端状态摘要条 -->
        <div
          class="status-banner"
          :class="{
            'is-error': !loading && !cloudState.loadSucceed,
            'is-ready': !loading && cloudState.loadSucceed && cloudState.lastUpdate,
          }"
        >
          <n-icon :size="18" class="status-icon">
            <component :is="statusIcon" />
          </n-icon>
          <span class="status-text">{{ statusText }}</span>
        </div>

        <!-- 同步方向操作卡 -->
        <div class="sync-action-grid">
          <button
            type="button"
            class="sync-action-card"
            :disabled="loading || syncing"
            @click="handleUpload"
          >
            <span class="action-icon-box">
              <n-icon :size="24"><CloudUploadOutlined /></n-icon>
            </span>
            <span class="action-copy">
              <span class="action-title">上传到云端</span>
              <span class="action-desc">用当前本地进度覆盖云端存档</span>
            </span>
          </button>

          <button
            type="button"
            class="sync-action-card"
            :disabled="loading || syncing"
            @click="handleDownload"
          >
            <span class="action-icon-box">
              <n-icon :size="24"><CloudDownloadOutlined /></n-icon>
            </span>
            <span class="action-copy">
              <span class="action-title">从云端下载</span>
              <span class="action-desc">用云端存档覆盖当前本地进度</span>
            </span>
          </button>
        </div>
      </div>
    </n-spin>
  </MyModal>
</template>

<style scoped>
.sync-modal-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 2px;
}

.status-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  background-color: var(--color-bg-embedded);
  border: 1px solid var(--color-border);
  font-size: 13px;
  color: var(--color-text-sub);
}

.status-banner.is-ready .status-icon {
  color: var(--color-primary);
}

.status-banner.is-error {
  color: var(--color-error);
  border-color: color-mix(in srgb, var(--color-error) 35%, transparent);
  background-color: color-mix(in srgb, var(--color-error) 8%, transparent);
}

.status-icon {
  flex-shrink: 0;
}

.status-text {
  font-variant-numeric: tabular-nums;
  line-height: 1.4;
}

.sync-action-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.sync-action-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
  padding: 18px 14px;
  border-radius: 8px;
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-embedded);
  color: var(--color-text);
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease,
    transform 0.12s ease;
}

.sync-action-card:hover:not(:disabled) {
  border-color: var(--color-primary);
  background-color: color-mix(in srgb, var(--color-primary) 6%, var(--color-bg-embedded));
}

.sync-action-card:active:not(:disabled) {
  transform: scale(0.985);
}

.sync-action-card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.sync-action-card:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.action-icon-box {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-primary);
  flex-shrink: 0;
}

.action-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.action-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
  line-height: 1.3;
}

.action-desc {
  font-size: 12px;
  color: var(--color-text-sub);
  line-height: 1.4;
}

@media (max-width: 540px) {
  .sync-action-grid {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .sync-action-card {
    flex-direction: row;
    text-align: left;
    padding: 12px 14px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sync-action-card {
    transition: none;
  }

  .sync-action-card:active:not(:disabled) {
    transform: none;
  }
}
</style>
