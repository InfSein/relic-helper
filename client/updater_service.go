package main

import (
	"context"
	"log"
	"runtime"
	"sync"
	"time"

	"github.com/egoist/mygo"
)

// ClientInfo 描述当前 Windows 客户端运行环境，供前端判断版本与更新能力。
type ClientInfo struct {
	Platform       string `json:"platform"`
	Arch           string `json:"arch"`
	Version        string `json:"version"`
	UpdaterEnabled bool   `json:"updaterEnabled"`
}

// UpdateState 描述后台静默更新的实时状态，通过事件同步至前端。
type UpdateState struct {
	Status         string  `json:"status"` // idle | checking | downloading | ready | error
	CurrentVersion string  `json:"currentVersion"`
	TargetVersion  string  `json:"targetVersion,omitempty"`
	Notes          string  `json:"notes,omitempty"`
	Progress       float64 `json:"progress,omitempty"`
	Error          string  `json:"error,omitempty"`
}

// CheckUpdateResult 为用户手动点击“检查更新”时的即时响应结果。
type CheckUpdateResult struct {
	Status         string `json:"status"` // up-to-date | updating | ready | disabled | error
	CurrentVersion string `json:"currentVersion"`
	TargetVersion  string `json:"targetVersion,omitempty"`
	Message        string `json:"message"`
}

// ClientUpdateEvent 在更新状态变化时广播给所有前端页面。
var ClientUpdateEvent = mygo.NewEvent[UpdateState]("client-update-state")

// UpdateService 统一管理客户端自动更新状态与防重入控制。
type UpdateService struct {
	mu      sync.Mutex
	running bool
	state   UpdateState
}

func newUpdateService() *UpdateService {
	return &UpdateService{
		state: UpdateState{
			Status:         "idle",
			CurrentVersion: mygo.App.Version(),
		},
	}
}

// Snapshot 返回当前更新状态副本。
func (s *UpdateService) Snapshot() UpdateState {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.state
}

// setState 更新状态并广播给前端页面。
func (s *UpdateService) setState(next UpdateState) {
	if next.CurrentVersion == "" {
		next.CurrentVersion = mygo.App.Version()
	}
	s.mu.Lock()
	s.state = next
	s.mu.Unlock()
	ClientUpdateEvent.Broadcast(next)
}

// StartSilentCheckOnLaunch 启动 3 秒后在后台执行静默检查与更新，避免影响首屏速度。
func (s *UpdateService) StartSilentCheckOnLaunch() {
	go func() {
		time.Sleep(3 * time.Second)
		s.runSilentCheck()
	}()
}

// runSilentCheck 在后台启动静默检查并安装更新（防重入）。
func (s *UpdateService) runSilentCheck() {
	s.mu.Lock()
	if s.running || s.state.Status == "ready" {
		s.mu.Unlock()
		return
	}
	s.running = true
	s.mu.Unlock()

	defer func() {
		s.mu.Lock()
		s.running = false
		s.mu.Unlock()
	}()

	runDesktopSilentUpdate(context.Background(), s)
}

// CheckNow 供用户手动触发更新检查，立即返回检查结论；若发现新版本则转入后台静默下载安装。
func (s *UpdateService) CheckNow(ctx context.Context) CheckUpdateResult {
	current := mygo.App.Version()

	s.mu.Lock()
	if s.state.Status == "ready" {
		target := s.state.TargetVersion
		s.mu.Unlock()
		return CheckUpdateResult{
			Status:         "ready",
			CurrentVersion: current,
			TargetVersion:  target,
			Message:        "新版本 v" + target + " 已在后台安装完成，重启即可生效",
		}
	}
	if s.running {
		target := s.state.TargetVersion
		s.mu.Unlock()
		return CheckUpdateResult{
			Status:         "updating",
			CurrentVersion: current,
			TargetVersion:  target,
			Message:        "正在检查或后台下载更新，请稍候",
		}
	}
	if !mygo.Updater.Enabled() {
		s.mu.Unlock()
		return CheckUpdateResult{
			Status:         "disabled",
			CurrentVersion: current,
			Message:        "当前构建未启用自动更新（如开发模式或缺少写入权限）",
		}
	}
	s.running = true
	s.mu.Unlock()

	s.setState(UpdateState{Status: "checking"})

	up, err := mygo.Updater.Check(ctx)
	if err != nil {
		log.Printf("[updater] 手动检查更新失败: %v", err)
		s.setState(UpdateState{Status: "idle"})
		s.mu.Lock()
		s.running = false
		s.mu.Unlock()
		return CheckUpdateResult{
			Status:         "error",
			CurrentVersion: current,
			Message:        "检查更新失败，请检查网络连接后重试",
		}
	}
	if up == nil {
		log.Printf("[updater] 手动检查更新：当前已是最新版本 v%s", current)
		s.setState(UpdateState{Status: "idle"})
		s.mu.Lock()
		s.running = false
		s.mu.Unlock()
		return CheckUpdateResult{
			Status:         "up-to-date",
			CurrentVersion: current,
			Message:        "当前已是最新版本 v" + current,
		}
	}

	// 发现新版本后保持 running 锁，交由后台协程静默下载安装
	go func() {
		defer func() {
			s.mu.Lock()
			s.running = false
			s.mu.Unlock()
		}()
		installDesktopUpdate(context.Background(), s, up)
	}()

	return CheckUpdateResult{
		Status:         "updating",
		CurrentVersion: current,
		TargetVersion:  up.Version,
		Message:        "发现新版本 v" + up.Version + "，正在后台静默下载安装",
	}
}

// ClientBridge 是暴露给前端通过 window.mygo.call 调用的 Go 服务。
type ClientBridge struct {
	updates *UpdateService
}

// GetInfo 返回客户端版本、运行平台与自动更新启用状态。
func (b *ClientBridge) GetInfo() ClientInfo {
	return ClientInfo{
		Platform:       runtime.GOOS,
		Arch:           runtime.GOARCH,
		Version:        mygo.App.Version(),
		UpdaterEnabled: mygo.Updater.Enabled(),
	}
}

// GetUpdateState 返回最新的后台更新状态，防止前端挂载晚于更新完成事件。
func (b *ClientBridge) GetUpdateState() UpdateState {
	return b.updates.Snapshot()
}

// CheckUpdate 响应用户手动检查更新，并返回检查结果。
func (b *ClientBridge) CheckUpdate(ctx context.Context) CheckUpdateResult {
	return b.updates.CheckNow(ctx)
}

// Relaunch 重启桌面客户端，使已静默安装好的新版本立即生效。
func (b *ClientBridge) Relaunch() error {
	log.Printf("[updater] 响应用户操作，重启应用以切换到新版本")
	mygo.App.Relaunch()
	return nil
}

// SetTitleBarTheme 将前端明暗主题同步给系统窗口，使 Windows 隐藏标题栏右上角控制按钮图标颜色随之切换。
func (b *ClientBridge) SetTitleBarTheme(isDark bool) {
	if isDark {
		mygo.Theme.SetSource(mygo.ThemeDark)
	} else {
		mygo.Theme.SetSource(mygo.ThemeLight)
	}
}
