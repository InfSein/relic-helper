import {
  HomeFilled,
  NoteAltFilled,
  EventNoteFilled,
  AdsClickOutlined,
  AlignVerticalCenterOutlined,
  MenuBookOutlined,
  CalculateOutlined,
  DownloadOutlined,
  HistoryOutlined,
  UpdateOutlined,
} from '@vicons/material'
import { relicData } from '@/assets/data'
import { useClientUpdater } from '@/composables/useClientUpdater'
import { isMyGoClient } from '@/utils/mygo-bridge'
import { renderIcon } from '@/utils/ui'

// #region 自定义菜单项
type MenuItem =
  | {
    type: 'title',
    label: string
  }
  | {
    type: 'router',
    icon: Component,
    label: string,
    routeKey: string,
  }
  | {
    type: 'button',
    icon: Component,
    label: string,
    onClick: () => void,
  }

const menuData = reactive({
  currMenu: '',
  menuCollapsed: false,
})

const useAppMenu = () => {
  const route = useRoute()
  const router = useRouter()
  const inClient = isMyGoClient()
  const { checkUpdateWithFeedback } = useClientUpdater()

  const handleCheckUpdates = () => {
    void checkUpdateWithFeedback()
  }

  const menuItems = computed((): MenuItem[] => {
    return [
      {
        type: 'router',
        icon: HomeFilled,
        label: '首页',
        routeKey: '/',
      },
      {
        type: 'router',
        icon: NoteAltFilled,
        label: '进度总览',
        routeKey: '/po',
      },
      ...Object.values(relicData.relicGroups).map((group) => {
        const items: MenuItem[] = [
          {
            type: 'title',
            label: menuData.menuCollapsed ? group.short_zh : group.name_zh,
          },
          {
            type: 'router',
            icon: EventNoteFilled,
            label: '概览',
            routeKey: `/${group.rtkey}/overview`,
          },
          {
            type: 'router',
            icon: CalculateOutlined,
            label: '素材统计',
            routeKey: `/${group.rtkey}/demand`,
          },
        ]

        if (group.rtkey === 'relic') {
          items.push({
            type: 'router',
            icon: AlignVerticalCenterOutlined,
            label: '魂晶计时器',
            routeKey: '/relic/atma',
          })
          items.push({
            type: 'router',
            icon: MenuBookOutlined,
            label: '黄道文书图鉴',
            routeKey: '/relic/book',
          })
        } else if (group.rtkey === 'phantom') {
          items.push({
            type: 'router',
            icon: AdsClickOutlined,
            label: '战斗的记忆',
            routeKey: '/phantom/memo',
          })
        }

        return items
      }).flat(),
      {
        type: 'title',
        label: menuData.menuCollapsed ? '关于' : '关于项目',
      },
      // 网页端展示“客户端下载”，客户端内隐藏下载页入口并替换为“检查更新”
      inClient
        ? {
            type: 'button',
            icon: UpdateOutlined,
            label: '检查更新',
            onClick: () => {
              void handleCheckUpdates()
            },
          }
        : {
            type: 'router',
            icon: DownloadOutlined,
            label: '客户端下载',
            routeKey: '/download',
          },
      {
        type: 'router',
        icon: HistoryOutlined,
        label: '更新日志',
        routeKey: '/changelog',
      },
    ]
  })

  const appMenuOptions = computed(() => {
    return menuItems.value.map((item) => {
      switch (item.type) {
        case 'title':
          return {
            type: 'group',
            key: item.label,
            label: item.label,
            children: [],
          }
        case 'router':
          return {
            label: item.label,
            key: `router_${item.routeKey}`,
            icon: renderIcon(item.icon),
            onClick: () => {
              router.push(item.routeKey)
            },
          }
        case 'button':
          return {
            label: item.label,
            key: item.label,
            icon: renderIcon(item.icon),
            onClick: item.onClick,
          }
      }
    })
  })

  const updateCurrMenu = (path: string | null) => {
    if (!path) return
    menuData.currMenu = `router_${path}`
  }
  watch(
    () => route.matched.length > 0 ? route.path : null,
    updateCurrMenu,
    { immediate: true },
  )

  return {
    menuData,
    appMenuOptions,
  }
}

export default useAppMenu
