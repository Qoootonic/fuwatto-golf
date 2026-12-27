// npm run check … 全キャラ × 全コーディネート × 全クラブの持ち方・振り方と、外部モデルの差し替えをブラウザで調べる
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { makeExternal, makeBoneless } from './external.mjs';
const ROOT = new URL('../../', import.meta.url).pathname;
let chromium; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { console.error('playwright が必要です: npm i -D playwright && npx playwright install chromium'); process.exit(2); }
const LIM = { grip: 0.002, pull: 0.008, head: 0.004, arm: 0.015 }; // m
const server = await createServer({ root: ROOT, server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen(); const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
mkdirSync(ROOT + 'node_modules/.cache', { recursive: true }); const ext = await makeExternal(ROOT + 'node_modules/.cache/external-test.glb'), bare = await makeBoneless(ROOT + 'node_modules/.cache/boneless-test.glb');
const open = async () => { const p = await browser.newPage({ viewport: { width: 320, height: 480 } }); p.on('pageerror', (e) => { bad++; console.log('✗ エラー', e.message); }); await p.goto(url + '#studio'); await p.waitForFunction(() => document.querySelector('#load.off, vite-error-overlay') || /失敗/.test(document.querySelector('#loadmsg')?.textContent), null, { timeout: 60000 }); if (!(await p.$('#load.off'))) throw new Error('アプリを読み込めませんでした'); await p.evaluate(() => { app.renderer.setAnimationLoop(null); }); return p; };
const line = (r) => { const e = []; if (r.grip > LIM.grip) e.push('握り'); if (r.pull > LIM.pull) e.push('届かない'); if (Math.abs(r.headY) > LIM.head) e.push('ヘッドの高さ'); if (r.shaft.hit) e.push('シャフト→' + r.shaft.part + '@' + r.shaft.t.toFixed(2)); if (r.arm.depth > LIM.arm) e.push('腕→' + r.arm.part + '@' + r.arm.t.toFixed(2)); return [e, `握り${(r.grip * 1000).toFixed(1)}mm 引き寄せ${(r.pull * 1000).toFixed(0)}mm ヘッド${(r.headY * 1000).toFixed(0)}mm 腕${(r.arm.depth * 1000).toFixed(0)}mm`]; };
// 1 組 = 服（番号）と体型。体型の両端は、ふつうの服と水着の両方で調べる
const small = { height: 0, bust: -1, hips: -1, build: -1, waist: -1, legs: -1, arms: -1 }, big = { bust: 1, hips: 1, build: 1, waist: 1, legs: 1, arms: 1 }, STD = { height: 0, bust: 0, hips: 0, build: 0, waist: 0, legs: 0, arms: 0 };
const jobs = [['mina', [[0, STD], [1, STD], [2, STD]]], ['mina', [[3, STD], [4, STD], [5, STD]]], ['mina', [[6, STD], [7, STD], [8, STD]]], ['mina', [[9, STD], [10, STD], [11, STD], [12, STD]]], ['mina', [[2, { ...big, height: 164 }], [0, { ...small, height: 150 }]]], ['mina', [[0, { ...big, height: 164 }], [8, { ...big, height: 180 }], [5, { ...big, height: 150 }]]], ['mina', [[7, { ...big, height: 164 }], [1, { ...small, height: 180 }]]], ['ren', [[0, STD], [1, STD], [2, STD]]], ['ren', [[3, STD], [4, STD], [5, STD], [6, STD]]], ['ren', [[2, { ...small, height: 162 }], [0, { ...big, height: 195 }], [5, { ...big, height: 162 }]]]].map(([who, half], i) => ({ who, half, first: !i }));
const N = Math.min(jobs.length, Math.max(2, cpus().length)); await Promise.all(Array.from({ length: N }, async () => { for (let j; (j = jobs.shift()); ) await run(j); }));
async function run({ who, half, first }) {
  const p = await open(), rs = await p.evaluate(async ({ who, half }) => { const { checkSync } = await import('/src/core/check.js'); const c = app.chars.find((q) => q.id === who), out = []; for (const [i, sh] of half) { const n = Object.keys(c.def.presets)[i]; c.preset(n); c.setShape(sh); await c.ready(); const { SPECIALS } = await import('/src/core/specials.js'); for (const id of ['driver', 'fuwa', 'iron', 'putter', ...(i === 0 && !sh.bust ? Object.keys(SPECIALS) : [])]) out.push({ name: c.name + '「' + n + '」' + (sh.bust ? `${sh.height}cm・${sh.bust > 0 ? '大' : '小'}` : ''), ...checkSync(c, id, 40) }); } return out; }, { who, half });
  if (first) { // 差し替え
    await p.evaluate(() => { app.setMode('idle'); document.querySelectorAll('#tabs button')[0].click(); }); await p.setInputFiles('#glb', ext); await p.waitForFunction(() => app.extMsg && !/読み込んで/.test(app.extMsg), null, { timeout: 30000 });
    const q = await p.evaluate(async () => { const { checkSync } = await import('/src/core/check.js'); const c = app.chars.find((k) => k.id.startsWith('ext')); return c ? { msg: app.extMsg, rs: ['driver', 'fuwa', 'iron', 'putter'].map((id) => checkSync(c, id, 16)) } : { msg: app.extMsg, rs: [] }; });
    console.log(q.msg); if (!q.rs.length) bad++; for (const r of q.rs) rs.push({ name: '差し替えモデル', ...r });
    // 骨の無いモデルに骨を入れ、4 本のクラブを振らせ、保存して開き直す
    await p.setInputFiles('#glb', bare); await p.waitForSelector('#rig', { timeout: 30000 }); await p.evaluate(() => { app.extMsg = ''; [...document.querySelectorAll('#rig button')].find((b) => /この位置で/.test(b.textContent)).click(); }); await p.waitForFunction(() => app.extMsg, null, { timeout: 30000 });
    const z = await p.evaluate(async () => { const { checkSync } = await import('/src/core/check.js'); let c = app.active; const rs = ['driver', 'fuwa', 'iron', 'putter'].map((id) => checkSync(c, id, 16)); c.saveName = 'テスト'; app.saveBack = await app.saveChar(c, true); const e = app.roster.list.find((q) => q.name === 'テスト'); const { makeCharacter } = await import('/src/core/roster.js'); const d = e && await makeCharacter(e, app.heads); return { msg: app.extMsg, rs, saved: !!d && !!d.h.map.leftHand, rigged: c.rigged }; }); console.log(z.msg); if (!z.rigged || !z.saved) bad++; console.log(`${z.rigged && z.saved ? '✓' : '✗'} 骨入れ・保存・開き直し`); for (const r of z.rs) rs.push({ name: '骨入れモデル', ...r });
  }
  for (const r of rs) { const [e, t] = line(r); if (e.length) bad++; console.log(`${e.length ? '✗' : '✓'} ${r.name} ${r.club}: ${t}${e.length ? ' … ' + e.join(' / ') : ''}`); }
  await p.close();
}
await browser.close(); await server.close(); console.log(bad ? `問題 ${bad} 件` : 'すべて合格'); process.exit(bad ? 1 : 0);
