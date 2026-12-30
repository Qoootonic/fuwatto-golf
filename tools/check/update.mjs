// npm run check:update … exe の自動アップデートを確かめる（新しい版を見つける・途中から取り直す・中身を確かめる・入れかわる・記録が残る）。先に npm run build
// Windows では本物の exe と Edge の窓で、ほかでは同じ中身を窓なしで調べる
import { spawn, execFileSync, execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, existsSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../../', import.meta.url)), WIN = process.platform === 'win32', X = WIN ? '.exe' : '', dir = mkdtempSync(join(tmpdir(), 'ふわっと 更新 ')), data = join(dir, 'data'), app = join(dir, 'あそぶ GOLF (1)' + X), PORT = 8795, U = `http://127.0.0.1:${PORT}`;
let bad = 0; const ok = (v, t) => { if (!v) bad++; console.log((v ? '✓ ' : '✗ ') + t); }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, s) => { for (const e = Date.now() + s * 1000; Date.now() < e; await wait(250)) { try { if (await f()) return true; } catch { /* まだ */ } } return false; }, get = async (p) => (await fetch(U + p, { signal: AbortSignal.timeout(3000) })).json(), post = (p, o) => fetch(U + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Fuwatto': '1' }, body: JSON.stringify(o) }), hash = (b) => createHash('sha256').update(b).digest('hex');
rmSync(ROOT + 'win/web', { recursive: true, force: true }); cpSync(ROOT + 'dist', ROOT + 'win/web', { recursive: true });
const make = (n, out) => execFileSync('go', ['build', '-ldflags', `-s -w ${WIN ? '-H windowsgui ' : ''}-X main.buildNo=${n}`, '-o', out, '.'], { cwd: ROOT + 'win', stdio: 'inherit', env: { ...process.env, CGO_ENABLED: '0' } });
make(5, app); make(6, join(dir, 'next')); const was = hash(readFileSync(app)), next = readFileSync(join(dir, 'next')), good = { build: 6, size: next.length, sha256: hash(next) };
// 置き場所のまね。cut: ここまで送ったら切る
let ver = { ...good, build: 5 }, cut = 0; const asked = []; const web = createServer((q, r) => { if (q.url.endsWith('version.json')) return r.end(JSON.stringify(ver)); if (!q.url.endsWith('FuwattoGOLF.exe')) return r.writeHead(404).end(); const at = +(/bytes=(\d+)-/.exec(q.headers.range || '')?.[1] || 0); asked.push(at); r.writeHead(at ? 206 : 200, { 'Content-Length': next.length - at }); if (cut) r.write(next.subarray(at, cut), () => setTimeout(() => r.destroy(), 300)); else r.end(next.subarray(at)); }); await new Promise((f) => web.listen(0, '127.0.0.1', f)); const url = `http://127.0.0.1:${web.address().port}/`;
let p; const start = (...a) => { p = spawn(app, ['-data', data, '-port', String(PORT), '-update-url', url, ...(WIN ? [] : ['-no-window']), ...a], { stdio: 'ignore' }); p.done = new Promise((f) => p.once('exit', f)); }, st = async () => (await get('/api/update')).state, stop = async () => { p.kill(); await p.done; await wait(300); };
const edges = () => execSync(`powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"Name='msedge.exe'\\" | Where-Object { $_.CommandLine -like '*--app=http://127.0.0.1:${PORT}*' } | ForEach-Object { $_.ProcessId }"`).toString().split(/\s+/).filter(Boolean).sort().join(), close = () => { for (const i of edges().split(',').filter(Boolean)) try { execSync(`taskkill /F /T /PID ${i}`, { stdio: 'ignore' }); } catch { /* 先に閉じた */ } };
const quiet = ['-no-window'];
start(...quiet); ok(await until(async () => (await st()) === 'latest', 30) && !asked.length, '同じ版なら、何も取らない'); ok((await post('/api/restart', {})).status === 409, '準備ができていないときは、切りかえない'); await stop();
ver = { ...good, sha256: 'a'.repeat(64) }; start(...quiet); ok(await until(async () => (await st()) === 'fail', 60) && hash(readFileSync(app)) === was && !existsSync(app + '.new'), '中身が合わないファイルには、入れかえない'); await stop();
ver = good; cut = 3e6; asked.length = 0; start(...quiet); ok(await until(async () => (await st()) === 'fail', 60) && hash(readFileSync(app)) === was, '途中で切れても、いまの版のまま遊べる'); await stop();
cut = 0; asked.length = 0; start(); ok(await until(async () => (await st()) === 'ready', 90) && asked.length === 1 && asked[0] > 0, `次に開くと、続きから取る（${asked}バイト目から）`); ok(hash(readFileSync(app)) === good.sha256, '新しい exe に入れかわっている（名前はそのまま）');
if (WIN) ok(await until(async () => (await get('/api/who')).windows > 0, 60), 'ゲームの窓が開いている'); const w0 = WIN ? edges() : '';
await post('/api/sync', { put: { 'check/x': { v: 7, t: Date.now() } } }); const old = p; ok((await post('/api/restart', {})).ok, '「切りかえる」を受けつける'); await Promise.race([old.done, wait(15000)]); ok(old.exitCode === 0, '前の exe は終わる');
ok(await until(async () => (await get('/api/who')).build === 6, 30), '新しい exe が、同じアドレスで動き出す'); ok((await (await post('/api/sync', { rev: 0, put: {} })).json()).data['check/x']?.v === 7, '記録はそのまま');
if (WIN) { ok(await until(async () => (await get('/api/who')).windows > 0, 30) && w0 && edges() === w0, '窓は閉じずに、そのまま続く'); }
ok(await until(() => !existsSync(app + '.old') && !existsSync(app + '.new') && !existsSync(join(data, 'update')), 40), '古い exe と途中のファイルは片づく'); ok(await until(async () => (await st()) === 'latest', 20), '新しい版になったあとは「最新」');
if (WIN) { close(); ok(await until(async () => { try { await get('/api/who'); return false; } catch { return true; } }, 50), '窓を閉じると、新しい exe も終わる'); } else process.kill((await get('/api/who')).pid);
web.close(); await wait(1000); try { rmSync(dir, { recursive: true, force: true }); } catch { /* 使っているものが残っていれば、そのまま */ }
console.log(bad ? `問題 ${bad} 件` : 'すべて合格'); process.exit(bad ? 1 : 0);
