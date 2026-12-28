// セーブデータ。項目ごとに「値と更新時刻」を持ち、まず端末のブラウザへ書く。
// 家の PC のサーバー（server/server.mjs）から開いているときは、変わった項目だけをやり取りして同期する。
// つながらない間の変更は「未送信」の印を付けて残し、つながったときにまとめて送る。
const KEY = 'fuwatto-golf.save.v1', MAX_THUMB = 60000;
const rid = () => Math.random().toString(36).slice(2, 10);
class Save {
  constructor() {
    this.d = {}; this.rev = 0; this.ok = true; this.state = 'local'; this.fns = new Set(); this.dev = 'd' + rid(); this.server = false;
    try { const q = JSON.parse(localStorage.getItem(KEY) || 'null'); if (q && typeof q.d === 'object') { this.d = q.d; this.rev = q.rev || 0; this.dev = q.dev || this.dev; this.srv = q.srv; } } catch { this.ok = false; }
    this.migrate();
  }
  migrate() { // 前の版の保存（キャラ一覧）を引き継ぐ
    try { const old = JSON.parse(localStorage.getItem('fuwatto-golf.roster.v1') || 'null'); if (Array.isArray(old)) { for (const e of old) if (e?.id && !this.d['char/' + e.id]) this.set('char/' + e.id, { kind: 'studio', ...e }); localStorage.removeItem('fuwatto-golf.roster.v1'); } } catch { /* 読めなければ新しく始める */ }
  }
  write() { try { localStorage.setItem(KEY, JSON.stringify({ d: this.d, rev: this.rev, dev: this.dev, srv: this.srv })); this.ok = true; } catch { this.ok = false; } return this.ok; }
  get(k, def = null) { const e = this.d[k]; return e && e.v !== null ? e.v : def; }
  set(k, v) { const old = this.d[k]; this.d[k] = { v: v === null ? null : JSON.parse(JSON.stringify(v)), t: Math.max(Date.now(), (old?.t || 0) + 1), n: 1 }; const ok = this.write(); this.emit([k]); this.soon(); return ok; }
  del(k) { return this.d[k] ? this.set(k, null) : true; }
  list(prefix) { return Object.keys(this.d).filter((k) => k.startsWith(prefix) && this.d[k].v !== null).map((k) => [k.slice(prefix.length), this.d[k].v]); }
  // 足し算の記録（通貨・経験値など）。端末ごとに分けて持つので、同時に遊んでも消えない
  add(name, o) { const k = `sum/${name}/${this.dev}`, q = { ...this.get(k, {}) }; for (const i in o) q[i] = (q[i] || 0) + o[i]; this.set(k, q); }
  sum(name) { const o = {}; for (const [, v] of this.list(`sum/${name}/`)) for (const i in v) o[i] = (o[i] || 0) + v[i]; return o; }
  on(f) { this.fns.add(f); return () => this.fns.delete(f); }
  emit(keys) { for (const f of this.fns) f(keys); }
  // ── 同期 ──
  async connect() { // 自分を配っているサーバーが同期に対応しているか調べる
    if (this.started) return this.sync(); this.started = true;
    addEventListener('online', () => this.sync()); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.sync(); else this.flush(); }); setInterval(() => document.visibilityState === 'visible' && this.sync(), 30000);
    return this.sync();
  }
  soon() { if (!this.started) return; clearTimeout(this.tm); this.tm = setTimeout(() => this.sync(), 1500); }
  flush() { if (this.server && this.dirty().length) this.sync(); }
  dirty() { return Object.keys(this.d).filter((k) => this.d[k].n); }
  async sync() {
    if (this.busy) { this.again = true; return; } this.busy = true;
    try {
      const keys = this.dirty(), put = {}; for (const k of keys) put[k] = { v: this.d[k].v, t: this.d[k].t };
      const r = await fetch('./api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Fuwatto': '1' }, body: JSON.stringify({ rev: this.rev, srv: this.srv || null, put }), signal: AbortSignal.timeout?.(8000) });
      if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) throw 0; const q = await r.json(); if (q.app !== 'fuwatto-golf') throw 0;
      this.server = true; const changed = [];
      if (this.srv && q.srv !== this.srv) { for (const k in this.d) if (!(k in put)) this.d[k].n = 1; this.again = true; } // サーバーのデータが作り直されていたら、手元の全部を送り直す
      for (const k of keys) if (this.d[k].t === put[k].t) delete this.d[k].n;
      for (const k in q.data) { const e = q.data[k], m = this.d[k]; if (!m || e.t > m.t) { this.d[k] = { v: e.v, t: e.t }; changed.push(k); } }
      this.rev = q.rev; this.srv = q.srv; this.write(); this.state = 'sync'; this.emit(changed); await this.blobs?.(q.blobs || []);
    } catch { this.state = this.server || this.srv ? 'offline' : 'local'; this.emit([]); }
    this.busy = false; if (this.again) { this.again = false; this.soon(); }
  }
  get label() { const n = this.dirty().length; return !this.ok ? 'この端末には保存できません' : globalThis.FUWATTO_EXE && this.state === 'sync' ? 'このPCに保存' : this.state === 'sync' ? '家のPCと同期ずみ' : this.state === 'offline' ? `家のPCにつながりません（${n}件をあとで送ります）` : 'この端末に保存'; }
}
export const save = new Save(); export const newId = rid; export { MAX_THUMB };
