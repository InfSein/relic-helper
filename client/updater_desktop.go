package main

import (
	"context"
	"log"
	"time"

	"github.com/egoist/mygo"
)

func initDesktopUpdater() {
	// 注册 ghproxy.io 优先、GitHub 直连兜底的更新源
	mygo.Updater.SetSource(mirrorUpdateSource{})
}

// runDesktopSilentUpdate 在桌面端启动后静默检查、下载并安装更新；
// 替换完成后通知前端展示轻提示，下次打开或用户点击重启后即生效。
func runDesktopSilentUpdate(ctx context.Context, s *UpdateService) {
	if rolled := mygo.Updater.RolledBack(); rolled != "" {
		log.Printf("[updater] 检测到上一版本 v%s 启动异常，已自动回滚至稳定版本", rolled)
	}

	if !mygo.Updater.Enabled() {
		log.Printf("[updater] 当前构建未启用自动更新（如开发模式或无写入权限），跳过检查")
		return
	}

	s.setState(UpdateState{Status: "checking"})

	up, err := mygo.Updater.Check(ctx)
	if err != nil {
		log.Printf("[updater] 后台静默检查更新失败: %v", err)
		s.setState(UpdateState{Status: "idle"})
		return
	}
	if up == nil {
		log.Printf("[updater] 当前已是最新版本 v%s", mygo.App.Version())
		s.setState(UpdateState{Status: "idle"})
		return
	}

	installDesktopUpdate(ctx, s, up)
}

// installDesktopUpdate 执行签名校验与静默安装替换，并节流向前端广播下载进度与就绪通知。
func installDesktopUpdate(ctx context.Context, s *UpdateService, up *mygo.Update) {
	log.Printf("[updater] 发现新版本 v%s，开始后台静默下载安装", up.Version)
	s.setState(UpdateState{
		Status:        "downloading",
		TargetVersion: up.Version,
		Notes:         up.Notes,
		Progress:      0,
	})

	lastEmit := time.Time{}
	err := up.Install(ctx, func(downloaded, total int64) {
		if total <= 0 {
			return
		}
		now := time.Now()
		if now.Sub(lastEmit) < 300*time.Millisecond && downloaded < total {
			return
		}
		lastEmit = now
		pct := float64(downloaded) * 100 / float64(total)
		s.setState(UpdateState{
			Status:        "downloading",
			TargetVersion: up.Version,
			Notes:         up.Notes,
			Progress:      pct,
		})
	})
	if err != nil {
		log.Printf("[updater] 静默下载安装 v%s 失败: %v", up.Version, err)
		s.setState(UpdateState{
			Status:        "error",
			TargetVersion: up.Version,
			Error:         err.Error(),
		})
		return
	}

	log.Printf("[updater] 新版本 v%s 已静默安装就绪，下次启动自动生效", up.Version)
	s.setState(UpdateState{
		Status:        "ready",
		TargetVersion: up.Version,
		Notes:         up.Notes,
		Progress:      100,
	})
}
