// 自動アップデート。遊んでいるうらで新しい exe を取り、自分のファイルと入れかえる。次に開いたとき（または画面の「切りかえる」）から新しい版になる。
// 置き場所: GitHub の Releases（windows）。version.json に、版の番号と、exe の中身を確かめる値（sha256）がある。
package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"sync"
	"time"
)

const (
	updateURL = "https://github.com/qoootonic/fuwatto-golf/releases/download/windows/"
	exeName   = "FuwattoGOLF.exe"
	maxExe    = 1e9
)

// 版の番号。組み立てるときに入る（tools/exe.mjs の BUILD）。0 は手元で作ったもので、自動では新しくしない
var buildNo = "0"

type release struct {
	Build  int    `json:"build"`
	Size   int64  `json:"size"`
	Sha256 string `json:"sha256"`
}
type updater struct {
	mu    sync.Mutex
	base  string
	dir   string // 途中まで取ったファイルを置く所
	self  string // いま動いている exe
	build int
	state string // off 使わない / check 調べている / latest 最新 / load 取っている / ready 入れかえずみ / fail あとでもう一度 / manual この場所では入れかえられない
	next  int
	got   int64
	size  int64
	c     http.Client
}

func newUpdater(base, dir string) *updater {
	n, _ := strconv.Atoi(buildNo)
	u := &updater{base: base, dir: filepath.Join(dir, "update"), build: n, state: "check"}
	t := http.DefaultTransport.(*http.Transport).Clone()
	t.ResponseHeaderTimeout = 30 * time.Second
	u.c.Transport = t
	self, err := os.Executable()
	if err == nil {
		self, err = filepath.EvalSymlinks(self)
	}
	u.self = self
	q, e := url.Parse(base)
	if n == 0 || err != nil || e != nil || (q.Scheme != "https" && q.Hostname() != "127.0.0.1") {
		u.state = "off"
	}
	return u
}

func (u *updater) set(s string) { u.mu.Lock(); u.state = s; u.mu.Unlock() }
func (u *updater) info() map[string]any {
	u.mu.Lock()
	defer u.mu.Unlock()
	p := 0
	if u.size > 0 {
		p = int(u.got * 100 / u.size)
	}
	return map[string]any{"state": u.state, "build": u.build, "next": u.next, "percent": p}
}

func (u *updater) run() {
	if u.state == "off" {
		return
	}
	for i := 0; i < 30; i++ { // 前の exe は、終わるまで消せない
		if err := os.Remove(u.self + ".old"); err == nil || os.IsNotExist(err) {
			break
		}
		time.Sleep(time.Second)
	}
	_ = os.Remove(u.self + ".new")
	for {
		wait := 30 * time.Minute
		switch err := u.once(); {
		case errors.Is(err, errPlace):
			u.set("manual")
			return
		case err != nil:
			u.set("fail")
		case u.next > u.build:
			u.set("ready")
			return
		default:
			u.set("latest")
			wait = 3 * time.Hour
		}
		time.Sleep(wait)
	}
}

var errPlace = errors.New("この場所では入れかえられません")

func (u *updater) once() error {
	r, err := u.c.Get(u.base + "version.json")
	if err != nil {
		return err
	}
	b, err := io.ReadAll(io.LimitReader(r.Body, 4096))
	r.Body.Close()
	var v release
	if err != nil {
		return err
	}
	if r.StatusCode != 200 || json.Unmarshal(b, &v) != nil || len(v.Sha256) != 64 || v.Size <= 0 || v.Size > maxExe {
		return errors.New("版の情報を読めません")
	}
	if v.Build <= u.build {
		_ = os.RemoveAll(u.dir)
		return nil
	}
	// 入れかえられる場所か、取る前に確かめる
	f, err := os.Create(u.self + ".new")
	if err != nil {
		return errPlace
	}
	f.Close()
	_ = os.Remove(u.self + ".new")
	u.mu.Lock()
	u.state, u.size, u.got = "load", v.Size, 0
	u.mu.Unlock()
	part := filepath.Join(u.dir, v.Sha256+".part")
	if err := u.fetch(v, part); err != nil {
		return err
	}
	if err := u.swap(part, v.Sha256); err != nil {
		return err
	}
	_ = os.RemoveAll(u.dir)
	u.mu.Lock()
	u.next = v.Build
	u.mu.Unlock()
	return nil
}

// 途中で閉じても、次に開いたときに続きから取る
func (u *updater) fetch(v release, part string) error {
	if l, _ := os.ReadDir(u.dir); true {
		for _, e := range l {
			if e.Name() != filepath.Base(part) {
				_ = os.Remove(filepath.Join(u.dir, e.Name()))
			}
		}
	}
	if err := os.MkdirAll(u.dir, 0o755); err != nil {
		return err
	}
	f, err := os.OpenFile(part, os.O_CREATE|os.O_RDWR, 0o644)
	if err != nil {
		return err
	}
	defer f.Close()
	at, err := f.Seek(0, io.SeekEnd)
	if err != nil {
		return err
	}
	if at > v.Size {
		at = 0
		_, _ = f.Seek(0, io.SeekStart)
		if err := f.Truncate(0); err != nil {
			return err
		}
	}
	if at == v.Size {
		return nil
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	idle := time.AfterFunc(time.Minute, cancel) // 1 分なにも届かなければ、いちどやめる
	defer idle.Stop()
	q, err := http.NewRequestWithContext(ctx, "GET", u.base+exeName, nil)
	if err != nil {
		return err
	}
	if at > 0 {
		q.Header.Set("Range", fmt.Sprintf("bytes=%d-", at))
	}
	r, err := u.c.Do(q)
	if err != nil {
		return err
	}
	defer r.Body.Close()
	if r.StatusCode == 200 && at > 0 { // 続きからは取れなかったので、はじめから
		at = 0
		_, _ = f.Seek(0, io.SeekStart)
		if err := f.Truncate(0); err != nil {
			return err
		}
	} else if r.StatusCode != 200 && r.StatusCode != 206 {
		return fmt.Errorf("取れませんでした（%d）", r.StatusCode)
	}
	buf := make([]byte, 256<<10)
	for {
		n, err := r.Body.Read(buf)
		if n > 0 {
			idle.Reset(time.Minute)
			if at += int64(n); at > v.Size {
				break // 大きさが合わない。中身の確かめで捨てる
			}
			if _, e := f.Write(buf[:n]); e != nil {
				return e
			}
			u.mu.Lock()
			u.got = at
			u.mu.Unlock()
		}
		if err == io.EOF {
			break
		}
		if err != nil {
			return err
		}
	}
	if at < v.Size {
		return io.ErrUnexpectedEOF
	}
	return nil
}

// 中身が正しいときだけ、いまの exe を .old によけて、新しいものを同じ名前で置く
func (u *updater) swap(part, sum string) error {
	in, err := os.Open(part)
	if err != nil {
		return err
	}
	tmp, old := u.self+".new", u.self+".old"
	out, err := os.OpenFile(tmp, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o755)
	if err != nil {
		in.Close()
		return errPlace
	}
	h := sha256.New()
	_, err = io.Copy(io.MultiWriter(out, h), in)
	in.Close()
	if err == nil {
		err = out.Sync()
	}
	if e := out.Close(); err == nil {
		err = e
	}
	if err == nil && hex.EncodeToString(h.Sum(nil)) != sum {
		_ = os.Remove(part)
		err = errors.New("中身が合いません")
	}
	if err != nil {
		_ = os.Remove(tmp)
		return err
	}
	_ = os.Remove(old)
	if err := os.Rename(u.self, old); err != nil {
		_ = os.Remove(tmp)
		return errPlace
	}
	if err := os.Rename(tmp, u.self); err != nil {
		_ = os.Rename(old, u.self)
		_ = os.Remove(tmp)
		return err
	}
	return nil
}

// 新しい exe を開く。窓はそのままで、裏で動いているものだけが入れかわる
func (u *updater) start(args ...string) error {
	c := exec.Command(u.self, args...)
	if err := c.Start(); err != nil {
		return err
	}
	return c.Process.Release()
}
