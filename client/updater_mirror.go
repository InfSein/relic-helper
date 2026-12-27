package main

import (
	"context"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"runtime"
	"strings"
	"time"
)

const (
	githubRepo   = "InfSein/relic-helper"
	mirrorPrefix = "https://ghproxy.io/"
)

// updateHTTPClient 不设整体 Timeout，避免大体积安装包下载被提前打断，
// 仅对建连、TLS 握手和响应头等待设超时。
var updateHTTPClient = &http.Client{
	Transport: &http.Transport{
		Proxy: http.ProxyFromEnvironment,
		DialContext: (&net.Dialer{
			Timeout:   15 * time.Second,
			KeepAlive: 30 * time.Second,
		}).DialContext,
		TLSHandshakeTimeout:   15 * time.Second,
		ResponseHeaderTimeout: 20 * time.Second,
		IdleConnTimeout:       60 * time.Second,
	},
}

// buildMirrorURL 对 GitHub 静态资源下载链接自动拼接 ghproxy.io 镜像前缀。
func buildMirrorURL(rawURL string) (string, bool) {
	if strings.HasPrefix(rawURL, mirrorPrefix) {
		return rawURL, false
	}
	if strings.HasPrefix(rawURL, "https://github.com/") ||
		strings.HasPrefix(rawURL, "https://raw.githubusercontent.com/") {
		return mirrorPrefix + rawURL, true
	}
	return rawURL, false
}

// openURLWithMirror 优先通过 ghproxy.io 镜像站下载；若镜像失败则自动回退 GitHub 直连。
func openURLWithMirror(ctx context.Context, rawURL string) (io.ReadCloser, error) {
	if mirrored, ok := buildMirrorURL(rawURL); ok {
		body, err := httpGetBody(ctx, mirrored)
		if err == nil {
			return body, nil
		}
		log.Printf("[updater] 镜像站请求失败 (%s)，自动回退直连: %v", mirrored, err)
	}
	return httpGetBody(ctx, rawURL)
}

// httpGetBody 发起带上下文和 User-Agent 的 GET 请求并校验 200 状态码。
func httpGetBody(ctx context.Context, targetURL string) (io.ReadCloser, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, targetURL, nil)
	if err != nil {
		return nil, fmt.Errorf("构造更新请求失败: %w", err)
	}
	req.Header.Set("User-Agent", "RelicHelper-Updater")

	resp, err := updateHTTPClient.Do(req)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode != http.StatusOK {
		resp.Body.Close()
		return nil, fmt.Errorf("HTTP %d (%s)", resp.StatusCode, targetURL)
	}
	return resp.Body, nil
}

// mirrorUpdateSource 实现 mygo.UpdateSource，使桌面端自动更新清单与差分/完整包均优先走镜像站。
// 所有下载产物仍由 MyGo 内置 Ed25519 签名严格校验，保障安全防篡改。
type mirrorUpdateSource struct{}

func (mirrorUpdateSource) Manifest(ctx context.Context, _ bool) (io.ReadCloser, error) {
	target := runtime.GOOS + "-" + runtime.GOARCH
	manifestURL := fmt.Sprintf(
		"https://github.com/%s/releases/latest/download/update-%s.json",
		githubRepo,
		target,
	)
	return openURLWithMirror(ctx, manifestURL)
}

func (mirrorUpdateSource) Open(ctx context.Context, rawURL string) (io.ReadCloser, error) {
	return openURLWithMirror(ctx, rawURL)
}
