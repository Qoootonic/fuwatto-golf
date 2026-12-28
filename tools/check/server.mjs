// EXE=… で、Windows 用の exe と同じ中身（win/）も調べられる。
// 同期サーバーの点検。2 台の端末が交互に書いたとき、データが食い違わないか
import { spawn } from 'node:child_process';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
let ng = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) ng++; }, dir = await mkdtemp(join(tmpdir(), 'fuwatto-')), PORT = 8791 + (process.pid % 100), U = `http://127.0.0.1:${PORT}`;
const start = async () => { const p = spawn(...(process.env.EXE ? [process.env.EXE, ['-no-window', '-port', PORT, '-data', dir]] : [process.execPath, [new URL('../../server/server.mjs', import.meta.url).pathname]]), { env: { ...process.env, PORT, DATA: dir }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise((r) => p.stdout.once('data', r)); return p; }, stop = (p) => new Promise((r) => { p.once('exit', r); p.kill(); });
const H = { 'Content-Type': 'application/json', 'X-Fuwatto': '1' }, sync = async (o, h = H) => { const r = await fetch(U + '/api/sync', { method: 'POST', headers: h, body: JSON.stringify(o) }); return [r.status, await r.json()]; }; let p = await start();
try {
  const [, a] = await sync({ rev: 0, put: { 'char/x': { v: { n: 1 }, t: 100 }, 'sum/total/A': { v: { coin: 5 }, t: 100 } } }); ok(a.app === 'fuwatto-golf' && a.rev === 1, '端末Aが書く');
  const [, b] = await sync({ rev: 0, put: { 'char/x': { v: { n: 0 }, t: 50 }, 'sum/total/B': { v: { coin: 7 }, t: 60 } } }); ok(b.data['char/x'].v.n === 1 && b.data['sum/total/A'] && b.data['sum/total/B'], '端末Bの古い変更は負け、通貨は両方残る');
  const [, c] = await sync({ rev: a.rev, srv: a.srv, put: {} }); ok(!c.data['char/x'] && c.data['sum/total/B'].v.coin === 7, '端末Aには、変わった分だけ届く'); await sync({ rev: c.rev, srv: a.srv, put: { 'char/x': { v: null, t: 200 } } }); const [, d] = await sync({ rev: b.rev, srv: b.srv, put: {} }); ok(d.data['char/x'].v === null, '消したことも伝わる');
  await Promise.all(Array.from({ length: 20 }, (_, i) => sync({ rev: 0, put: { ['k/' + i]: { v: i, t: 1 } } }))); await stop(p); p = await start(); const [, e] = await sync({ rev: 0, put: {} }); ok(e.srv === a.srv && Array.from({ length: 20 }, (_, i) => e.data['k/' + i]?.v === i).every(Boolean), '再起動しても残る（同時に20件書いても欠けない）'); JSON.parse(await readFile(join(dir, 'save.json'), 'utf8'));
  ok((await sync({ put: {} }, { 'Content-Type': 'application/json' }))[0] === 403 && (await sync({ put: {} }, { ...H, Origin: 'http://evil.example' }))[0] === 403, 'ほかのサイトからの書き込みは断る'); const glb = Buffer.concat([Buffer.from('glTF'), Buffer.alloc(64)]); const put = (id, x) => fetch(`${U}/api/blob/${id}`, { method: 'PUT', headers: { 'X-Fuwatto': '1' }, body: x }).then((r) => r.status);
  ok((await put('m1', glb)) === 200 && (await put('m2', Buffer.from('nope'))) === 400 && (await put('..%2Fz', glb)) === 404 && (await (await fetch(`${U}/api/blob/m1`)).arrayBuffer()).byteLength === 68, 'AIモデルの受け渡し（GLB以外と変な名前は断る）'); ok((await fetch(`${U}/..%2f..%2fpackage.json`)).status === 404 && (await fetch(`${U}/%2e%2e/package.json`)).status === 404, '外のファイルは見せない');
} finally { await stop(p); await rm(dir, { recursive: true }); }
console.log(ng ? `${ng} 件の不合格` : 'すべて合格'); process.exit(ng ? 1 : 0);
