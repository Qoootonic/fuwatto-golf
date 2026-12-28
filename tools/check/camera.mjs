// npm run check:camera … パターゴルフで、打った球がいつも画面の中にいるか（各コース 3 ホール、スマホとパソコンの大きさ。強すぎる球も打つ）。ALL=1 で全ホール、COURSE=pt_ice,pt_lab … そのコースだけ
import { createServer } from 'vite'; import { createRequire } from 'node:module'; import { PUTTS } from '../../src/game/data/putts.js';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = new URL('../../', import.meta.url).pathname; const server = await createServer({ root: ROOT, server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0, N = 0; const only = process.env.COURSE?.split(','), list = PUTTS.flatMap((c, i) => only && !only.includes(c.id) ? [] : c.holes.filter((h) => process.env.ALL || h.no % 6 === (i % 6)).map((h) => [c.id, h.no, `${c.name} ${h.no}番`]));
const run = async (w, h, L) => {
  const p = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage(); p.on('pageerror', (e) => { bad++; console.log('✗ エラー', e.message); }); await p.goto(server.resolvedUrls.local[0]); await p.waitForSelector('#load.off', { state: 'attached', timeout: 90000 });
  for (const [c, n, name] of L) {
    const r = await p.evaluate(async ([c, n]) => {
      const a = app; a.r.setAnimationLoop(null); a.r.render = () => {}; a.begin('easy', 'click', { kind: 'one', course: c, no: n, rival: null, sky: 'sunny' }); for (let i = 0; i < 500 && a.phase !== 'intro'; i++) await new Promise((r) => setTimeout(r, 20));
      const step = () => { a.busy = false; a.clock = performance.now() - 16.7; a.frame(); }; let n1 = 0, out = 0, far = 0, stuck = false;
      for (const k of [1, 1.45, 1]) { for (let i = 0; i < 900 && !['aim', 'result'].includes(a.phase); i++) step(); if (a.phase !== 'aim') break; a.fire(Math.min(1, a.ctl.mark * k), k > 1 ? 0.5 : 0, true); let i = 0; for (; i < 3000 && ['swing', 'flight', 'settle'].includes(a.phase); i++) { step(); if (a.phase !== 'flight') continue; a.cam.updateMatrixWorld(true); const v = a.W.ball.position.clone(); far = Math.max(far, v.distanceTo(a.cam.position)); v.project(a.cam); n1++; if (v.z > 1 || Math.max(Math.abs(v.x), Math.abs(v.y)) > 0.85) out++; } stuck ||= i >= 3000; }
      return { n1, out, far, stuck };
    }, [c, n]); N += r.n1; const ok = r.n1 > 30 && !r.out && r.far < 7.5 && !r.stuck; if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${name} ${w}×${h}: ${r.n1}コマ 画面の外${r.out} いちばん遠い${r.far.toFixed(1)}m${r.stuck ? ' 終わらない' : ''}`);
  }
};
const h = Math.ceil(list.length / 3); await Promise.all([run(390, 844, list.slice(0, h)), run(844, 390, list.slice(h, 2 * h)), run(1280, 720, list.slice(2 * h))]);
await browser.close(); await server.close(); console.log(bad ? `問題 ${bad} 件` : `すべて合格（${N}コマ）`); process.exit(bad ? 1 : 0);
