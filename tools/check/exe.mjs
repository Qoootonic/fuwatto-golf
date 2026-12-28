// npm run check:exe … Windows で exe を開き、窓が出る・保存が残る・閉じたら終わる・もう一度開ける、を確かめる
import { spawn, execSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
if (process.platform !== 'win32') { console.log('Windows でだけ調べられます'); process.exit(0); }
const EXE = new URL('../../release/FuwattoGOLF.exe', import.meta.url).pathname.slice(1), dir = mkdtempSync(join(tmpdir(), 'ふわっと ')), U = 'http://127.0.0.1:8791', shots = 'release/check'; mkdirSync(shots, { recursive: true });
let bad = 0; const ok = (v, t) => { if (!v) bad++; console.log((v ? '✓ ' : '✗ ') + t); }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, s) => { for (const e = Date.now() + s * 1000; Date.now() < e; await wait(500)) { try { if (await f()) return true; } catch { /* まだ */ } } return false; }, who = async () => (await fetch(U + '/api/who')).json();
const start = () => { const p = spawn(EXE, ['-data', dir], { stdio: 'ignore' }); p.done = new Promise((r) => p.once('exit', (c) => { p.code = c; r(c); })); return p; }, edges = () => execSync(`powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"Name='msedge.exe'\\" | Where-Object { $_.CommandLine -like '*8791*' } | ForEach-Object { $_.ProcessId }"`).toString().split(/\s+/).filter(Boolean), close = () => { for (const i of edges()) try { execSync(`taskkill /F /T /PID ${i}`, { stdio: 'ignore' }); } catch { /* 先に閉じた */ } };
let p = start(); ok(await until(async () => (await who()).windows > 0, 60), 'exe を開くと、Edge の窓でゲームが開く'); ok(edges().length > 0, 'アドレス欄のない専用の窓で開いている');
ok(await until(() => existsSync(join(dir, 'save.json')), 60), 'ゲームの保存が PC のファイルに入る（日本語と空白のある場所）'); await wait(12000);
execSync(`powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $s=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $b=New-Object System.Drawing.Bitmap $s.Width,$s.Height; [System.Drawing.Graphics]::FromImage($b).CopyFromScreen(0,0,0,0,$b.Size); $b.Save('${shots}/screen.png'); $t=New-Object System.Drawing.Bitmap $b,640,480; $t.Save('${shots}/small.jpg',[System.Drawing.Imaging.ImageFormat]::Jpeg)"`); if (process.env.SHOT) console.log('画面の控え ' + readFileSync(shots + '/small.jpg').toString('base64')); // 記録だけで画面を見られるように
const q = start(); await Promise.race([q.done, wait(15000)]); ok(q.code === 0 && p.code === undefined, '2 回開いても、二重に動かない');
const H = { 'Content-Type': 'application/json', 'X-Fuwatto': '1' }, sync = async (o, h = H) => { const r = await fetch(U + '/api/sync', { method: 'POST', headers: h, body: JSON.stringify(o) }); return [r.status, await r.json()]; }; await sync({ put: { 'check/x': { v: { n: 7 }, t: Date.now() } } }); ok((await sync({ put: {} }, { 'Content-Type': 'application/json' }))[0] === 403, 'ほかのサイトからの書き込みは断る');
let n = 0; const files = ['index.html', 'audio/title.mp3', 'thumbs/tour.webp']; for (const f of files) { const r = await fetch(`${U}/${f}`); if (r.ok && (await r.arrayBuffer()).byteLength >= statSync('dist/' + f).size) n++; } ok(n === files.length, 'ゲームのファイルが中に入っている');
close(); await Promise.race([p.done, wait(40000)]); ok(p.code === 0, '窓を閉じると、exe も終わる');
p = start(); ok(await until(async () => (await who()).windows > 0, 60) && (await sync({ rev: 0, put: {} }))[1].data['check/x']?.v.n === 7 && JSON.parse(readFileSync(join(dir, 'save.json'), 'utf8')).d, '開き直しても、記録が残っている'); close(); await Promise.race([p.done, wait(40000)]); p.kill();
console.log(bad ? `問題 ${bad} 件` : 'すべて合格'); process.exit(bad ? 1 : 0);
