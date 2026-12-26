// npm run check … 全キャラ × 全コーディネート × 全クラブの持ち方・振り方と、外部モデルの差し替えをブラウザで調べる
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { makeExternal } from './external.mjs';
const ROOT = new URL('../../', import.meta.url).pathname;
let chromium; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { console.error('playwright が必要です: npm i -D playwright && npx playwright install chromium'); process.exit(2); }
const LIM = { grip: 0.002, pull: 0.008, head: 0.004, arm: 0.015 }; // m
const server = await createServer({ root: ROOT, server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen(); const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
mkdirSync(ROOT + 'node_modules/.cache', { recursive: true }); const ext = await makeExternal(ROOT + 'node_modules/.cache/external-test.glb');
const open = async () => { const p = await browser.newPage({ viewport: { width: 320, height: 480 } }); p.on('pageerror', (e) => { bad++; console.log('✗ エラー', e.message); }); await p.goto(url); await p.waitForSelector('#load.off', { state: 'attached', timeout: 90000 }); await p.evaluate(() => { app.renderer.setAnimationLoop(null); }); return p; };
const line = (r) => { const e = []; if (r.grip > LIM.grip) e.push('握り'); if (r.pull > LIM.pull) e.push('届かない'); if (Math.abs(r.headY) > LIM.head) e.push('ヘッドの高さ'); if (r.shaft.hit) e.push('シャフト→' + r.shaft.part + '@' + r.shaft.t.toFixed(2)); if (r.arm.depth > LIM.arm) e.push('腕→' + r.arm.part + '@' + r.arm.t.toFixed(2)); return [e, `握り${(r.grip * 1000).toFixed(1)}mm 引き寄せ${(r.pull * 1000).toFixed(0)}mm ヘッド${(r.headY * 1000).toFixed(0)}mm 腕${(r.arm.depth * 1000).toFixed(0)}mm`]; };
const jobs = []; for (const who of ['mina', 'ren']) for (const half of [[0, 1], [2, 3]]) jobs.push({ who, half });
await Promise.all(jobs.map(async ({ who, half }) => {
  const p = await open(), rs = await p.evaluate(async ({ who, half }) => { const { checkSync } = await import('/src/core/check.js'); const c = app.chars.find((q) => q.id === who), out = []; for (const i of half) { const n = Object.keys(c.def.presets)[i]; c.preset(n); for (const id of ['driver', 'fuwa', 'iron', 'putter']) out.push({ name: c.name + '「' + n + '」', ...checkSync(c, id, 40) }); } return out; }, { who, half });
  if (who === 'mina' && half[0] === 0) { // 差し替え
    await p.evaluate(() => { app.setMode('idle'); document.querySelectorAll('#tabs button')[1].click(); }); await p.setInputFiles('#glb', ext); await p.waitForFunction(() => app.extMsg, null, { timeout: 30000 });
    const q = await p.evaluate(async () => { const { checkSync } = await import('/src/core/check.js'); const c = app.chars.find((k) => k.id.startsWith('ext')); return c ? { msg: app.extMsg, rs: ['driver', 'fuwa', 'iron', 'putter'].map((id) => checkSync(c, id, 16)) } : { msg: app.extMsg, rs: [] }; });
    console.log(q.msg); if (!q.rs.length) bad++; for (const r of q.rs) rs.push({ name: '差し替えモデル', ...r });
  }
  for (const r of rs) { const [e, t] = line(r); if (e.length) bad++; console.log(`${e.length ? '✗' : '✓'} ${r.name} ${r.club}: ${t}${e.length ? ' … ' + e.join(' / ') : ''}`); }
  await p.close();
}));
await browser.close(); await server.close(); console.log(bad ? `問題 ${bad} 件` : 'すべて合格'); process.exit(bad ? 1 : 0);
