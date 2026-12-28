// npm run check:acts … 喜怒哀楽の全アクションを動かし、地面へのめり込み・頭や胴を通るクラブ・動きの飛びを調べる。ACTS_SHOT=フォルダ で連続写真も残す
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { makeExternal } from './external.mjs';
const ROOT = new URL('../../', import.meta.url).pathname, OUT = process.env.ACTS_SHOT, ONLY = process.env.ACTS_ONLY; const { chromium } = createRequire(import.meta.url)('playwright');
const EXT = ROOT + 'node_modules/.cache/acts-external.glb'; mkdirSync(ROOT + 'node_modules/.cache', { recursive: true }); await makeExternal(EXT); // 差し替えモデルでも調べる
const server = await createServer({ root: ROOT, server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen();
const jobs = [0, 1].flatMap((who) => (ONLY ? ['driver'] : ['driver', 'putter']).map((club) => ({ who, club, shot: !!OUT, only: ONLY }))).concat(OUT || ONLY ? [] : [{ who: 2, club: 'driver' }]), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
const run = async (job) => {
const p = await browser.newPage({ viewport: { width: 240, height: 300 } }); p.on('pageerror', (e) => { bad++; console.log('✗ エラー', e.message); });
await p.goto(server.resolvedUrls.local[0] + '#studio'); await p.waitForSelector('#load.off', { state: 'attached', timeout: 90000 }); await p.evaluate(() => app.renderer.setAnimationLoop(null));
if (job.who === 2) { await p.setInputFiles('#glb', EXT); await p.waitForFunction(() => app.chars[2], null, { timeout: 30000 }); }
return p.evaluate(async ({ who, club, shot, only }) => {
  const { ACTS, GESTURES, canAct, sexOf } = await import('/src/core/emotes.js'), out = [];
  const cam = app.cam.clone(); cam.clearViewOffset(); cam.fov = 30; cam.aspect = 0.8; cam.position.set(1.1, 1.5, 5); cam.lookAt(0, 0.92, 0); cam.updateProjectionMatrix();
  { const c = app.chars[who];
    app.chars.forEach((q) => (q.root.visible = q === c)); c.root.position.set(0, 0, 0); c.mode = 'idle'; const v = c.root.position.clone(), prev = {};
    for (const [kind, id, def] of [...Object.keys(ACTS).flatMap((k) => Object.keys(ACTS[k]).filter((i) => canAct(k, i, c.gender)).map((i) => [k, i, ACTS[k][i]])), ...Object.entries(GESTURES[sexOf(c.gender)]).map(([i, d]) => ['gesture', i, d])]) {
      if (only && !only.split(',').includes(id)) continue; c.setClub(club, {}); c.calm(); c.warp = true; c.update(0); c.emote(kind, { id, lv: 3 }); const len = c.act.len, r = { who: c.name, club, name: def.name, id, len, floor: 0, body: 9, jump: 0, nan: false }, N = 12; let cv, g; if (shot) { cv = document.createElement('canvas'); cv.width = 200 * N; cv.height = 250; g = cv.getContext('2d'); }
      let k = 0, first = true; const at = (o, l) => o.localToWorld(v.clone().set(0, l, 0)), L = () => c.sw.setup(club, c.spec).spec.L; const dt = 1 / 30, M = Math.round(len / dt);
      for (let i = 0; i <= M + 6; i++) {
        c.update(dt); c.root.updateMatrixWorld(true); const W = (b) => c.h.p[b].clone().applyMatrix4(c.h.root.matrixWorld), pts = {};
        for (const b of ['head', 'leftFoot', 'rightFoot', 'leftToes', 'rightToes', 'leftHand', 'rightHand', 'leftLowerLeg', 'rightLowerLeg', 'hips']) { pts[b] = W(b); if (!Number.isFinite(pts[b].x + pts[b].y + pts[b].z)) r.nan = true; if (pts[b].y < r.floor) { r.floor = pts[b].y; r.floorAt = b + '@' + (i * dt).toFixed(2); } if (!first) { const d = pts[b].distanceTo(prev[b]); if (d > r.jump) { r.jump = d; r.jumpAt = b + '@' + (i * dt).toFixed(2); } } prev[b] = pts[b]; }
        first = false; const a = at(c.club, 0), e = at(c.club, -L()), y = e.y; if (y < r.floor) { r.floor = y; r.floorAt = 'club@' + (i * dt).toFixed(2); }
        const chest = W('upperChest'), mid = W('spine'), hd = pts.head.clone().lerp(chest, -0.35); for (let u = 0.25; u <= 1; u += 0.05) { const q = a.clone().lerp(e, u); for (const [n, o, R] of [['頭', hd, 0.1], ['胸', chest, 0.09], ['腹', mid, 0.09]]) { const d = q.distanceTo(o) - R * c.scale; if (d < r.body) { r.body = d; r.bodyAt = n + '@' + (i * dt).toFixed(2); } } }
        if (shot && k < N && i >= Math.round((M * (k + 0.5)) / N)) { app.renderer.render(app.stage.scene, cam); const s = app.renderer.domElement; g.drawImage(s, 0, 0, s.width, s.height, 200 * k, 0, 200, 250); g.fillStyle = '#123'; g.font = '14px sans-serif'; g.fillText((i * dt).toFixed(2), 200 * k + 6, 16); k++; }
      }
      if (shot && club === 'driver') r.img = cv.toDataURL('image/jpeg', 0.85); out.push(r);
    }
  } return out;
}, job); };
const res = (await Promise.all(jobs.map(run))).flat();
if (OUT) mkdirSync(OUT, { recursive: true });
for (const r of res) { const e = []; if (r.nan) e.push('数値がこわれた'); if (r.floor < -0.02) e.push('地面の下 ' + r.floorAt); if (r.body < 0) e.push('クラブが体を通る ' + r.bodyAt); if (r.jump > 0.75) e.push('動きが飛ぶ ' + r.jumpAt); if (e.length) bad++; console.log(`${e.length ? '✗' : '✓'} ${r.who} ${r.club} ${r.name}: ${r.len.toFixed(1)}秒 地面${(r.floor * 100).toFixed(1)}cm 体まで${(r.body * 100).toFixed(1)}cm 1コマ最大${(r.jump * 100).toFixed(0)}cm ${e.join(' / ')}`); if (r.img) writeFileSync(`${OUT}/${r.who}-${r.id}.jpg`, Buffer.from(r.img.split(',')[1], 'base64')); }
await browser.close(); await server.close(); console.log(bad ? `問題 ${bad} 件` : 'すべて合格'); process.exit(bad ? 1 : 0);
