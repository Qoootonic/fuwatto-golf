// npm run check:studio … 試着室の全ボタンが、どの画面の大きさでも本当に押せるか。実際のタップと、点検の「自動で直す」も試す
import { createServer } from 'vite';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = new URL('../../', import.meta.url).pathname;
const server = await createServer({ root: ROOT, server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen(); const url = server.resolvedUrls.local[0];
const B = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0; const no = (t) => { bad++; console.log('✗ ' + t); };
const SIZES = [[320, 568], [390, 664], [768, 1024], [667, 331], [844, 390], [1024, 768], [1366, 650], [700, 600]], jobs = [...SIZES];
const open = async (w, h) => { const c = await B.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await c.newPage(); p.on('pageerror', (e) => no(`${w}×${h} エラー ${e.message}`)); await p.goto(url + '#studio'); await p.waitForFunction(() => window.app?.ui && document.querySelector('#load.off'), null, { timeout: 60000 }); await p.evaluate(() => app.renderer.setAnimationLoop(null)); return p; };
async function size([w, h]) {
  const p = await open(w, h), [n, L] = await p.evaluate(async () => {
    const out = new Set(), name = (e) => (e.getAttribute('aria-label') || e.textContent || e.id).slice(0, 14); let n = 0;
    const all = (at) => { const b = document.getElementById('body'); for (const e of document.querySelectorAll('#screen button,#screen input:not([type=file]),#screen select,#screen textarea')) {
      if (!e.getClientRects().length) continue; n++; if (b.contains(e)) { const a = e.getBoundingClientRect(), c = b.getBoundingClientRect(); if (a.top < c.top || a.bottom > c.bottom) b.scrollTop += a.top - c.top - c.height / 2 + a.height / 2; }
      const a = e.getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2; if (a.height < 36 || a.width < 34) out.add(`${at}「${name(e)}」が小さい ${a.width | 0}×${a.height | 0}`);
      for (const [X, Y] of [[x, y], [a.left + 6, y], [a.right - 6, y], [x, a.top + 5], [x, a.bottom - 5]]) { const t = document.elementFromPoint(X, Y); if (!t || !(e.contains(t) || (t.tagName === 'LABEL' && t.contains(e)))) { out.add(`${at}「${name(e)}」に指が届かない（${t ? t.id || t.className || t.tagName : '画面の外'}）`); break; } } } };
    for (const who of ['mina', 'ren']) { app.setWho(who); app.ui.draw(); for (const t of [...document.querySelectorAll('#tabs button')].map((b) => b.textContent)) { [...document.querySelectorAll('#tabs button')].find((b) => b.textContent === t).click(); await new Promise((r) => setTimeout(r, 280)); all(t); if (t === '服') for (const s of ['帽子', 'トップス']) { [...document.querySelectorAll('#body .chip')].find((b) => b.textContent === s)?.click(); all('服・' + s); } if (t === 'スイング') { [...document.querySelectorAll('#body .chip')].find((b) => /点検/.test(b.textContent)).click(); all('点検'); } } }
    return [n, [...out]];
  }); L.slice(0, 12).forEach((t) => no(`${w}×${h} ${t}`));
  // 本物のタップで、コーディネートを端から端まで選ぶ
  const tab = (t) => p.locator('#tabs button', { hasText: t }).first().tap(); await tab('服'); const N = await p.evaluate(() => Object.keys(app.active.def.presets)); let ok = 0; for (const k of N) { await p.locator('#body .chip', { hasText: k }).first().tap({ timeout: 5000 }).catch(() => {}); if (await p.evaluate((k) => app.active.presetName === k, k)) ok++; else no(`${w}×${h} コーディネート「${k}」をタップしても変わらない`); }
  // 下のパネルをたたんだまま画面を回しても、消えない
  if (h > w) { await p.locator('#fold').tap(); await p.setViewportSize({ width: h, height: w }); await p.waitForTimeout(400); if (!(await p.evaluate(() => { const a = document.getElementById('tabs').getBoundingClientRect(); return a.top >= 0 && a.bottom < innerHeight; }))) no(`${w}×${h} たたんで回すとパネルが消える`); }
  console.log(`${w}×${h} ${n} か所を確認、コーディネート ${ok}/${N.length}`); await p.context().close();
}
async function fix() { // わざと振り方をこわし、画面のボタンだけで直す
  const p = await open(390, 664), r = await p.evaluate(async () => { const { checkSync } = await import('/src/core/check.js'), { CLUBS } = await import('/src/core/clubspec.js'); for (const k of Object.keys(CLUBS).slice(6)) delete CLUBS[k]; const c = app.active, k = c.sw.setup('driver', CLUBS.driver).tracks.keys; let q = 7; const R = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let n = 0; n < 60; n++) { const i = [2, 3, 7, 8, 9][(R() * 5) | 0], o = { ...k[i] }; k[i].a += (R() * 2 - 1) * 60; k[i].pl += (R() * 2 - 1) * 30; k[i].h = k[i].h.map((v) => v + (R() * 2 - 1) * 0.25); c.sw.cache = {}; const t = k[i].t, s = checkSync(c, 'driver', 0, [t - 0.1, t - 0.05, t, t + 0.05, t + 0.1]); if (s.shaft.hit) return true; Object.assign(k[i], o); } return false; });
  if (!r) return no('当たる振り方を作れなかった'); const tap = (t) => p.locator('#screen button', { hasText: t }).first().tap(); await tap('スイング'); await tap('点検と自動'); await tap('点検して自動'); await p.waitForFunction(() => app.report && !app.busy, null, { timeout: 90000 });
  const q = await p.evaluate(async () => { const { good } = await import('/src/core/check.js'), { snapshot, clean } = await import('/src/core/roster.js'), c = app.active; return { n: app.report.filter((r) => r.was).length, left: app.report.filter((r) => !good(r)).length, keep: JSON.stringify(clean(snapshot(c)).fit) === JSON.stringify(c.fit) }; }); if (!q.n || q.left || !q.keep) no(`自動で直す: 引っかかり ${q.n}・残り ${q.left}・保存 ${q.keep}`); console.log(`自動で直す: ${q.n} 本を直し、残り ${q.left} 本`); await p.context().close();
}
await Promise.all([fix().catch((e) => no('自動で直す ' + e.message.slice(0, 200))), ...Array.from({ length: 3 }, async () => { for (let s; (s = jobs.shift()); ) await size(s).catch((e) => no(s + ' ' + e.message.slice(0, 200))); })]);
await B.close(); await server.close(); console.log(bad ? `問題 ${bad} 件` : 'すべて合格'); process.exit(bad ? 1 : 0);
