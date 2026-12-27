package main

import "testing"

func TestBuildMirrorURL(t *testing.T) {
	cases := []struct {
		name       string
		input      string
		wantURL    string
		wantMirror bool
	}{
		{
			name:       "GitHub release download",
			input:      "https://github.com/InfSein/relic-helper/releases/latest/download/update-windows-amd64.json",
			wantURL:    "https://ghproxy.io/https://github.com/InfSein/relic-helper/releases/latest/download/update-windows-amd64.json",
			wantMirror: true,
		},
		{
			name:       "Already mirrored",
			input:      "https://ghproxy.io/https://github.com/InfSein/relic-helper/releases/latest/download/page.zip",
			wantURL:    "https://ghproxy.io/https://github.com/InfSein/relic-helper/releases/latest/download/page.zip",
			wantMirror: false,
		},
		{
			name:       "GitHub API should not be mirrored",
			input:      "https://api.github.com/repos/InfSein/relic-helper/releases/latest",
			wantURL:    "https://api.github.com/repos/InfSein/relic-helper/releases/latest",
			wantMirror: false,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			gotURL, gotMirror := buildMirrorURL(tc.input)
			if gotURL != tc.wantURL || gotMirror != tc.wantMirror {
				t.Fatalf("buildMirrorURL(%q) = (%q, %v), want (%q, %v)", tc.input, gotURL, gotMirror, tc.wantURL, tc.wantMirror)
			}
		})
	}
}
