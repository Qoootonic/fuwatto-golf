package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

func alert(s string) {
	t, _ := syscall.UTF16PtrFromString(s)
	c, _ := syscall.UTF16PtrFromString(name)
	_, _, _ = syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), 0x30)
}

// 専用の窓（アドレス欄なし）で開く。Edge → Chrome → いつものブラウザ の順
func show(url, dir string) error {
	for _, b := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`} {
		for _, e := range []string{"ProgramFiles(x86)", "ProgramFiles", "ProgramW6432", "LOCALAPPDATA"} {
			root := os.Getenv(e)
			if root == "" {
				continue
			}
			f := filepath.Join(root, b)
			if _, err := os.Stat(f); err != nil {
				continue
			}
			c := exec.Command(f, "--app="+url, "--user-data-dir="+filepath.Join(dir, "window"), "--window-size=1280,800", "--no-first-run", "--no-default-browser-check", "--disable-background-mode", "--disable-features=Translate,msEdgeTranslate", "--autoplay-policy=no-user-gesture-required")
			if c.Start() == nil {
				go func() { _ = c.Wait() }()
				return nil
			}
		}
	}
	return exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
}
