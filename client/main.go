package main

import (
	"log"
	"os"
	"sync"

	"github.com/InfSein/relic-helper/client/locales"
	"github.com/egoist/mygo"
)

func main() {
	// mygo generate 会运行程序至 App.Run() 提取绑定签名，此时跳过单实例锁以免与正在运行的实例冲突
	if os.Getenv("MYGO_GENERATE") == "" {
		if !mygo.App.RequestSingleInstanceLock() {
			return
		}
	}

	initDesktopUpdater()

	updateService := newUpdateService()
	mygo.Bind(&ClientBridge{updates: updateService})

	var (
		winMu   sync.Mutex
		mainWin *mygo.Window
	)

	mygo.App.OnSecondInstance(func(_ []string, _ string) {
		winMu.Lock()
		w := mainWin
		winMu.Unlock()
		if w != nil {
			w.Restore()
			w.Focus()
		}
	})

	mygo.App.OnLocaleChanged(func(_ string) {
		winMu.Lock()
		w := mainWin
		winMu.Unlock()
		if w != nil {
			w.SetTitle(locales.AppTitle())
		}
	})

	mygo.App.WhenReady(func() {
		// 使用隐藏标题栏模式，保留 Windows 11 原生右上角窗口控制按钮（高 35px）
		// 并由前端绘制自定义顶栏与可拖拽区域，与 hqhelper 客户端保持一致
		w := mygo.NewWindow(mygo.WindowOptions{
			Title:           locales.AppTitle(),
			Width:           1280,
			Height:          820,
			MinWidth:        420,
			MinHeight:       540,
			TitleBarStyle:   mygo.TitleBarHidden,
			TitleBarHeight:  35,
			BackgroundColor: "light-dark(#ffffff, #101014)",
			StateKey:        "main",
			URL:             "/",
		})

		winMu.Lock()
		mainWin = w
		winMu.Unlock()

		// 启动后延迟在后台静默检查并安装更新，不阻塞冷启动首屏渲染
		updateService.StartSilentCheckOnLaunch()
	})

	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
