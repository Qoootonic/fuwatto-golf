// Windows 用の「ふわっとGOLF.exe」。ゲーム一式を中に持ち、この PC の中だけに配って、専用の窓で開く。
// 作り方: npm run exe （win/web に dist を写してから組み立てる）
// 保存先: %LOCALAPPDATA%\FuwattoGolf（save.json と models）。データの決まりは server/server.mjs と同じ。
package main

import (
	"bytes"
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

//go:embed all:web
var webFS embed.FS

//go:embed icon.png
var iconPNG []byte

const (
	name     = "ふわっとGOLF"
	basePort = 8791
	maxJSON  = 24e6
	maxBlob  = 120e6
	maxBlobs = 60
	// 窓が開いている間だけつながる線。すべて切れたら終わる
	aliveJS = `<meta name="google" content="notranslate"><link rel="icon" href="/app-icon.png"><script>window.FUWATTO_EXE=1;new EventSource('/api/alive')</script></head>`
)

var (
	keyRe  = regexp.MustCompile(`^[\w./-]{1,120}$`)
	idRe   = regexp.MustCompile(`^[\w-]{1,40}$`)
	types  = map[string]string{".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".glb": "model/gltf-binary", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".svg": "image/svg+xml"}
	errBig = errors.New("大きすぎます")
)

type entry struct {
	V json.RawMessage `json:"v"`
	T float64         `json:"t"`
	R int             `json:"r,omitempty"`
}
type database struct {
	Srv string           `json:"srv"`
	Rev int              `json:"rev"`
	D   map[string]entry `json:"d"`
}
type app struct {
	mu    sync.Mutex
	db    database
	dir   string
	host  string // 127.0.0.1:番号
	web   fs.FS
	lines int
	seen  bool
	last  time.Time
	up    *updater
	again func() error // 新しい exe に切りかえる
}

func rid(n int) string { b := make([]byte, n); _, _ = rand.Read(b); return hex.EncodeToString(b) }

func open(dir string) (*app, error) {
	a := &app{dir: dir, last: time.Now()}
	if err := os.MkdirAll(filepath.Join(dir, "models"), 0o755); err != nil {
		return nil, err
	}
	a.web, _ = fs.Sub(webFS, "web")
	f := filepath.Join(dir, "save.json")
	b, err := os.ReadFile(f)
	if err == nil {
		err = json.Unmarshal(b, &a.db)
		if err != nil || a.db.Srv == "" { // 読めないファイルは残して、新しく始める
			_ = os.WriteFile(fmt.Sprintf("%s.broken-%d", f, time.Now().UnixMilli()), b, 0o644)
			a.db = database{}
		}
	} else if !os.IsNotExist(err) {
		return nil, err
	}
	if a.db.Srv == "" {
		a.db.Srv = rid(6)
	}
	if a.db.D == nil {
		a.db.D = map[string]entry{}
	}
	return a, nil
}

// 書きかけで電源が切れても壊れないよう、別名で書いてから入れ替える
func replace(file string, b []byte) error {
	tmp := file + "." + rid(3) + ".tmp"
	f, err := os.Create(tmp)
	if err != nil {
		return err
	}
	_, err = f.Write(b)
	if err == nil {
		err = f.Sync()
	}
	if e := f.Close(); err == nil {
		err = e
	}
	if err == nil {
		err = os.Rename(tmp, file)
	}
	if err != nil {
		_ = os.Remove(tmp)
	}
	return err
}

func reply(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}
func fail(w http.ResponseWriter, code int, msg string) {
	reply(w, code, map[string]string{"error": msg})
}

func body(r *http.Request, max int64) ([]byte, error) {
	b, err := io.ReadAll(io.LimitReader(r.Body, max+1))
	if err == nil && int64(len(b)) > max {
		err = errBig
	}
	return b, err
}

func (a *app) blobs() []string {
	out := []string{}
	l, _ := os.ReadDir(filepath.Join(a.dir, "models"))
	for _, e := range l {
		if s, ok := strings.CutSuffix(e.Name(), ".glb"); ok {
			out = append(out, s)
		}
	}
	return out
}

func (a *app) sync(w http.ResponseWriter, r *http.Request) {
	b, err := body(r, maxJSON)
	if err != nil {
		fail(w, 413, err.Error())
		return
	}
	var m struct {
		Rev *float64                   `json:"rev"`
		Srv *string                    `json:"srv"`
		Put map[string]json.RawMessage `json:"put"`
	}
	if json.Unmarshal(b, &m) != nil {
		fail(w, 400, "bad request")
		return
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	lim, undo := float64(time.Now().Add(5*time.Minute).UnixMilli()), map[string]*entry{}
	for k, raw := range m.Put {
		var e struct {
			V json.RawMessage `json:"v"`
			T *float64        `json:"t"`
		}
		if !keyRe.MatchString(k) || json.Unmarshal(raw, &e) != nil || e.T == nil || e.V == nil {
			continue
		}
		t := min(*e.T, lim)
		old, ok := a.db.D[k]
		if ok && t <= old.T {
			continue
		}
		if ok {
			undo[k] = &old
		} else {
			undo[k] = nil
		}
		a.db.D[k] = entry{e.V, t, a.db.Rev + 1}
	}
	if len(undo) > 0 {
		a.db.Rev++
		q, err := json.Marshal(a.db)
		if err == nil {
			err = replace(filepath.Join(a.dir, "save.json"), q)
		}
		if err != nil { // 書けなかった分は受け取らなかったことにする（画面の側が、あとでもう一度送る）
			a.db.Rev--
			for k, e := range undo {
				if e == nil {
					delete(a.db.D, k)
				} else {
					a.db.D[k] = *e
				}
			}
			fail(w, 500, "保存できませんでした")
			return
		}
	}
	since := -1.0
	if m.Srv != nil && *m.Srv == a.db.Srv && m.Rev != nil {
		since = *m.Rev
	}
	data := map[string]entry{}
	for k, e := range a.db.D {
		if float64(e.R) > since {
			data[k] = entry{V: e.V, T: e.T}
		}
	}
	reply(w, 200, map[string]any{"app": "fuwatto-golf", "srv": a.db.Srv, "rev": a.db.Rev, "data": data, "blobs": a.blobs()})
}

func (a *app) blob(w http.ResponseWriter, r *http.Request, id string) {
	f := filepath.Join(a.dir, "models", id+".glb")
	switch r.Method {
	case "PUT":
		a.mu.Lock()
		defer a.mu.Unlock()
		if len(a.blobs()) >= maxBlobs {
			fail(w, 507, "モデルが多すぎます")
			return
		}
		b, err := body(r, maxBlob)
		if err != nil {
			fail(w, 413, err.Error())
		} else if !bytes.HasPrefix(b, []byte("glTF")) {
			fail(w, 400, "GLB ではありません")
		} else if replace(f, b) != nil {
			fail(w, 500, "保存できませんでした")
		} else {
			reply(w, 200, map[string]bool{"ok": true})
		}
	case "GET":
		b, err := os.ReadFile(f)
		if err != nil {
			fail(w, 404, "not found")
			return
		}
		w.Header().Set("Content-Type", "model/gltf-binary")
		_, _ = w.Write(b)
	default:
		fail(w, 404, "not found")
	}
}

func (a *app) alive(w http.ResponseWriter, r *http.Request) {
	fl, ok := w.(http.Flusher)
	if !ok {
		return
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-store")
	fmt.Fprint(w, "retry: 1000\n\n")
	fl.Flush()
	a.mu.Lock()
	a.lines++
	a.seen = true
	a.mu.Unlock()
	<-r.Context().Done()
	a.mu.Lock()
	a.lines--
	a.last = time.Now()
	a.mu.Unlock()
}

// 窓がすべて閉じて少したったら終わる（読み直しや、最後の保存を待つ）
func (a *app) closed() bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	d := time.Since(a.last)
	return a.lines == 0 && ((a.seen && d > 12*time.Second) || d > 3*time.Minute)
}

func (a *app) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Host != a.host { // ほかのサイトが、名前をすりかえて読みに来るのを断る
		fail(w, 403, "forbidden")
		return
	}
	p := r.URL.Path
	if strings.HasPrefix(p, "/api/") {
		if r.Method != "GET" {
			o := r.Header.Get("Origin")
			u, err := url.Parse(o)
			if r.Header.Get("X-Fuwatto") != "1" || (o != "" && (err != nil || u.Host != r.Host)) {
				fail(w, 403, "forbidden")
				return
			}
		}
		if p == "/api/sync" && r.Method == "POST" {
			a.sync(w, r)
		} else if p == "/api/alive" && r.Method == "GET" {
			a.alive(w, r)
		} else if p == "/api/who" && r.Method == "GET" {
			a.mu.Lock()
			n := a.lines
			a.mu.Unlock()
			reply(w, 200, map[string]any{"exe": "fuwatto-golf", "windows": n, "build": a.up.build, "pid": os.Getpid()})
		} else if p == "/api/update" && r.Method == "GET" {
			reply(w, 200, a.up.info())
		} else if p == "/api/restart" && r.Method == "POST" {
			a.restart(w)
		} else if id, ok := strings.CutPrefix(p, "/api/blob/"); ok && idRe.MatchString(id) {
			a.blob(w, r, id)
		} else {
			fail(w, 404, "not found")
		}
		return
	}
	if r.Method != "GET" && r.Method != "HEAD" {
		w.WriteHeader(405)
		return
	}
	f := strings.TrimPrefix(path.Clean(p), "/")
	if f == "" {
		f = "index.html"
	}
	b, err := []byte(nil), error(nil)
	if f == "app-icon.png" {
		b = iconPNG
	} else if b, err = fs.ReadFile(a.web, f); err != nil {
		http.Error(w, "見つかりません", 404)
		return
	}
	if f == "index.html" {
		b = bytes.Replace(b, []byte("</head>"), []byte(aliveJS), 1)
	}
	t := types[strings.ToLower(path.Ext(f))]
	if t == "" {
		t = "application/octet-stream"
	}
	w.Header().Set("Content-Type", t)
	if strings.HasPrefix(f, "assets/") {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	} else {
		w.Header().Set("Cache-Control", "no-cache")
	}
	http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(b))
}

// 入れかえずみのとき、新しい exe に引きつぐ。書いている途中では切りかえない
func (a *app) restart(w http.ResponseWriter) {
	if a.up.info()["state"] != "ready" {
		fail(w, 409, "まだ準備ができていません")
		return
	}
	a.mu.Lock() // ここから先の保存は、新しい exe が受け取る（画面の側が送り直す）
	if err := a.again(); err != nil {
		a.mu.Unlock()
		fail(w, 500, "切りかえられませんでした")
		return
	}
	reply(w, 200, map[string]bool{"ok": true})
	if f, ok := w.(http.Flusher); ok {
		f.Flush()
	}
	time.AfterFunc(300*time.Millisecond, func() { os.Exit(0) })
}

// 同じゲームがもう動いているか
func running(host string) bool {
	c := http.Client{Timeout: 2 * time.Second, Transport: &http.Transport{Proxy: nil}}
	r, err := c.Get("http://" + host + "/api/who")
	if err != nil {
		return false
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(r.Body, 200))
	return r.StatusCode == 200 && bytes.Contains(b, []byte(`"exe":"fuwatto-golf"`))
}

func main() {
	quiet := flag.Bool("no-window", false, "窓を開かずに動かす（点検用）")
	port := flag.Int("port", basePort, "番号")
	dir := flag.String("data", "", "保存先")
	upd := flag.String("update-url", updateURL, "新しい版の置き場所（点検用）")
	take := flag.Bool("takeover", false, "前の exe から引きつぐ（アップデートのとき、自分で付ける）")
	flag.Parse()
	if *dir == "" {
		d, err := os.UserCacheDir() // Windows では %LOCALAPPDATA%
		if err != nil {
			alert("保存する場所が見つかりません: " + err.Error())
			os.Exit(1)
		}
		*dir = filepath.Join(d, "FuwattoGolf")
	}
	var ln net.Listener
	var host string
	for i := 0; *take && i < 60 && ln == nil; i++ { // 前の exe が終わるのを待って、同じ番号で始める
		host = fmt.Sprintf("127.0.0.1:%d", *port)
		if ln, _ = net.Listen("tcp", host); ln == nil {
			time.Sleep(250 * time.Millisecond)
		}
	}
	for i := 0; i < 10 && ln == nil; i++ {
		host = fmt.Sprintf("127.0.0.1:%d", *port+i)
		l, err := net.Listen("tcp", host)
		if err == nil {
			ln = l
		} else if !*quiet && running(host) { // もう動いていれば、その窓をもう一つ開くだけにする
			show("http://"+host+"/", *dir)
			return
		}
	}
	if ln == nil {
		alert("ゲームを始められませんでした。PC を再起動してから、もう一度開いてください。")
		os.Exit(1)
	}
	a, err := open(*dir)
	if err != nil {
		alert("保存する場所を使えません: " + err.Error())
		os.Exit(1)
	}
	a.host = host
	a.up = newUpdater(*upd, *dir)
	a.again = func() error {
		_, n, _ := net.SplitHostPort(host)
		d, err := filepath.Abs(*dir)
		if err != nil {
			return err
		}
		return a.up.start("-takeover", "-port", n, "-data", d, "-update-url", *upd, fmt.Sprintf("-no-window=%t", *quiet))
	}
	go a.up.run()
	go func() { _ = http.Serve(ln, a) }()
	fmt.Println(name, "http://"+host+"/", *dir)
	if *quiet {
		select {}
	}
	for i := 0; *take && i < 40; i++ { // 前の窓がつながり直すのを待つ。来なければ、新しく窓を開く
		a.mu.Lock()
		*take = !a.seen
		a.mu.Unlock()
		time.Sleep(500 * time.Millisecond)
	}
	a.mu.Lock()
	seen := a.seen
	a.mu.Unlock()
	if seen {
		// 窓はもう開いている
	} else if err := show("http://"+host+"/", *dir); err != nil {
		alert("ゲームの窓を開けませんでした。Microsoft Edge か Google Chrome を入れてください。")
		os.Exit(1)
	}
	for !a.closed() {
		time.Sleep(time.Second)
	}
	a.mu.Lock() // 書いている途中では終わらない
}
