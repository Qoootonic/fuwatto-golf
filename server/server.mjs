// 家の PC で動かすサーバー。ゲームの配布と、セーブデータの同期をする。Node だけで動き、追加の部品はいらない。
//   node server/server.mjs            → http://localhost:8790
//   環境変数: PORT（番号）/ DATA（保存先のフォルダ。初めは save-data）
// つなげるのは、この PC 自身・家の中のネットワーク・Tailscale からだけ。
import { createServer } from 'node:http';
import { readFile, writeFile, rename, mkdir, stat, readdir, copyFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { join, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { randomBytes } from 'node:crypto';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), DIST = join(ROOT, 'dist'), DATA = process.env.DATA || join(ROOT, 'save-data'), PORT = +(process.env.PORT || 8790), FILE = join(DATA, 'save.json'), BLOB = join(DATA, 'models');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.glb': 'model/gltf-binary', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const MAX_JSON = 24e6, MAX_BLOB = 120e6, MAX_BLOBS = 60, KEY = /^[\w./-]{1,120}$/, ID = /^[\w-]{1,40}$/;
await mkdir(BLOB, { recursive: true });
let db = { srv: randomBytes(6).toString('hex'), rev: 0, d: {} };
try { db = JSON.parse(await readFile(FILE, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') { const bad = FILE + '.broken-' + Date.now(); await copyFile(FILE, bad); console.error(`セーブデータを読めませんでした。元のファイルを ${bad} に残し、新しく始めます。`); } }
// 書きかけで電源が切れても壊れないよう、別名で書いてから入れ替える
let saving = Promise.resolve(); const store = () => (saving = saving.catch(() => {}).then(async () => { const tmp = FILE + '.tmp'; await writeFile(tmp, JSON.stringify(db)); await rename(tmp, FILE); }));
const inside = (a = '') => { const ip = a.replace(/^::ffff:/, ''); if (ip === '127.0.0.1' || ip === '::1') return true; const p = ip.split('.').map(Number); if (p.length === 4) return p[0] === 10 || (p[0] === 192 && p[1] === 168) || (p[0] === 172 && p[1] >= 16 && p[1] < 32) || (p[0] === 100 && p[1] >= 64 && p[1] < 128) || (p[0] === 169 && p[1] === 254); return /^(fe[89ab]|f[cd])/i.test(ip); };
const body = (q, max) => new Promise((ok, ng) => { const a = []; let n = 0; q.on('data', (c) => { n += c.length; if (n > max) { ng(Object.assign(new Error('大きすぎます'), { code: 413 })); q.destroy(); } else a.push(c); }); q.on('end', () => ok(Buffer.concat(a))); q.on('error', ng); });
const json = (r, o, code = 200) => { r.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); r.end(JSON.stringify(o)); };
const blobs = async () => (await readdir(BLOB)).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4));
async function api(q, r, path) {
  // ほかのサイトのページから書き換えられないようにする
  if (q.method !== 'GET' && (q.headers['x-fuwatto'] !== '1' || (q.headers.origin && new URL(q.headers.origin).host !== q.headers.host))) return json(r, { error: 'forbidden' }, 403);
  if (path === '/api/sync' && q.method === 'POST') {
    const m = JSON.parse((await body(q, MAX_JSON)).toString('utf8')), put = m.put && typeof m.put === 'object' ? m.put : {}, lim = Date.now() + 5 * 60000; let ch = false;
    for (const k of Object.keys(put)) { const e = put[k]; if (!KEY.test(k) || !e || !Number.isFinite(e.t) || e.v === undefined) continue; const t = Math.min(e.t, lim), old = Object.hasOwn(db.d, k) ? db.d[k] : null; if (!old || t > old.t) { db.d[k] = { v: e.v, t, r: db.rev + 1 }; ch = true; } }
    if (ch) { db.rev++; await store(); } const since = m.srv === db.srv && Number.isFinite(m.rev) ? m.rev : -1, data = {}; for (const k in db.d) if (db.d[k].r > since) data[k] = { v: db.d[k].v, t: db.d[k].t }; return json(r, { app: 'fuwatto-golf', srv: db.srv, rev: db.rev, data, blobs: await blobs() });
  }
  const id = path.match(/^\/api\/blob\/([^/]+)$/)?.[1]; if (id && ID.test(id)) { const f = join(BLOB, id + '.glb');
    if (q.method === 'PUT') { if ((await blobs()).length >= MAX_BLOBS) return json(r, { error: 'モデルが多すぎます' }, 507); const b = await body(q, MAX_BLOB); if (b.subarray(0, 4).toString() !== 'glTF') return json(r, { error: 'GLB ではありません' }, 400); const tmp = f + '.' + randomBytes(3).toString('hex'); await writeFile(tmp, b); await rename(tmp, f); return json(r, { ok: true }); }
    if (q.method === 'GET') { try { const s = await stat(f); r.writeHead(200, { 'Content-Type': 'model/gltf-binary', 'Content-Length': s.size }); return createReadStream(f).pipe(r); } catch { return json(r, { error: 'not found' }, 404); } } }
  return json(r, { error: 'not found' }, 404);
}
async function page(q, r, path) {
  if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); return r.end(); } const f = normalize(join(DIST, path === '/' ? 'index.html' : path)); if (!f.startsWith(DIST + sep)) { r.writeHead(404); return r.end(); }
  try { const s = await stat(f); if (!s.isFile()) throw 0; const tag = `"${s.size.toString(36)}-${Math.floor(s.mtimeMs).toString(36)}"`, h = { 'Content-Type': TYPE[extname(f)] || 'application/octet-stream', 'Cache-Control': /[\\/]assets[\\/]/.test(f) ? 'public, max-age=31536000, immutable' : 'no-cache', ETag: tag }; if (q.headers['if-none-match'] === tag) { r.writeHead(304, h); return r.end(); } r.writeHead(200, { ...h, 'Content-Length': s.size }); if (q.method === 'HEAD') return r.end(); createReadStream(f).pipe(r); }
  catch { r.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); r.end(path === '/' ? '先に「npm run build」でゲームを作ってください。' : '見つかりません'); }
}
createServer(async (q, r) => {
  try { if (!inside(q.socket.remoteAddress)) { r.writeHead(403); return r.end(); } const path = decodeURIComponent(new URL(q.url, 'http://x').pathname); await (path.startsWith('/api/') ? api(q, r, path) : page(q, r, path)); } catch (e) { if (!r.headersSent) json(r, { error: e.code === 413 ? e.message : 'bad request' }, e.code === 413 ? 413 : 400); else r.end(); }
}).listen(PORT, () => { console.log(`ふわっとGOLF を開くアドレス:\n  この PC        http://localhost:${PORT}`); for (const [n, l] of Object.entries(networkInterfaces())) for (const a of l) if (a.family === 'IPv4' && !a.internal) console.log(`  ${a.address.startsWith('100.') ? 'Tailscale(iPhone) ' : '同じ家のWi-Fi '} http://${a.address}:${PORT}   (${n})`); console.log(`セーブデータ: ${DATA}\n止めるときは Ctrl + C`); });
