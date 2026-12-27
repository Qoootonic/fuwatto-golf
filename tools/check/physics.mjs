// ゲームの物理とコースの点検（描画なし）
import { COURSES, RANGE } from '../../src/game/data/courses.js';
import { CLUB_LIST, CLUB } from '../../src/game/data/clubs.js';
import { RIVALS } from '../../src/game/data/rivals.js';
import { Terrain, S, rng } from '../../src/game/terrain.js';
import { Sim, launch, YD, rollSpeed, R } from '../../src/game/physics.js';
import { shoot, windFix, powerFor, clubBySim, clubByDistance, puttRange, dist, aimPoint, cpuShot } from '../../src/game/shot.js';
let ng = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) ng++; }, f = (n, d = 1) => n.toFixed(d);
if (!process.argv[2]) ok(CLUB_LIST.every((c) => !c.special || (c.model && c.note && Number.isFinite(c.price))), '特別なクラブに形・説明・値段がある');
const PART = process.argv[2] ? +process.argv[2] : null;
if (PART === null) { // 表示のヤード = 平らな所で止まるまでの距離。転がりすぎないこと
  const flat = (g) => ({ hole: { water: [] }, height: () => 0, grad: () => [0, 0], surface: (x) => (x < 3 ? S.TEE : g), cells: new Map() }), hit = (c, p, g) => { const T = flat(g), m = new Sim(T), b = shoot(T, { x: 0, y: R, z: 0 }, { club: c.id, power: p, dir: 0 }); let top = 0; while (!b.stop) { m.step(b); top = Math.max(top, b.y); } return { yd: b.x / YD, roll: (b.x - b.land.x) / YD, top, t: b.t }; };
  for (const c of CLUB_LIST) { if (c.putter) continue; const a = hit(c, 1, S.FAIR), h = hit(c, 0.5, S.FAIR), g = hit(c, 1, S.GREEN), wood = c.wood || c.yd > 190, easy = (c.run ?? 1) < 1 || (c.hop ?? 1) > 1; /* 転がる・はねるのが売りのクラブは、上限を別にする */ ok(Math.abs(a.yd - c.yd) < 1.5 && Math.abs(h.yd - c.yd / 2) < 2.5 && a.top > (easy ? 11 : 12) && a.top < 36 && a.roll < c.yd * (easy ? 0.17 : 0.09) && g.roll < (wood || easy ? 24 : 13), `${c.name}: 表示${c.yd} → 100%で${f(a.yd)}・50%で${f(h.yd)}yd 転がり${f(a.roll)}（グリーン${f(g.roll)}）yd 高さ${f(a.top)}m ${f(a.t)}秒`); }
}
// 全ホールは時間がかかるので、4 つに分けて同時に調べる（引数なしの親が、番号つきの子を動かす）
if (PART === null) { const { spawn } = await import('node:child_process'); const rs = await Promise.all([0, 1, 2, 3].map((i) => new Promise((res) => { const q = spawn(process.execPath, [new URL(import.meta.url).pathname, String(i)]); let o = ''; q.stdout.on('data', (d) => (o += d)); q.stderr.on('data', (d) => (o += d)); q.on('close', (c) => res({ o, c })); }))); for (const q of rs) { console.log(q.o.trim()); if (q.c) ng++; } console.log(ng ? '\n不合格があります' : '\nすべて合格'); process.exit(ng ? 1 : 0); }
for (const course of COURSES) for (const hole of course.holes) {
  if (hole.no % 4 !== PART || (process.env.COURSE && course.id !== process.env.COURSE)) continue;
  const t0 = performance.now(), T = new Terrain(hole), ms = performance.now() - t0; console.log(`── ${course.name} ${hole.no}番 格子${T.nx}×${T.nz} 木${T.trees.length}本 ${f(ms, 0)}ms`);
  const tee = { x: hole.tee.x, z: hole.tee.z }; tee.y = T.height(tee.x, tee.z) + R; ok(T.surface(tee.x, tee.z) === S.TEE, 'ティーの場所');
  for (const [px, pz] of hole.pins) { const g = T.grad(px, pz); ok(T.surface(px, pz) === S.GREEN && T.sdGreen(px, pz) < -3 && Math.hypot(...g) < 0.05, `ピン(${px},${pz}) グリーンの中・傾き${f(Math.hypot(...g) * 100)}%`); }
  let mx = 0; for (let x = hole.green.x - 13; x < hole.green.x + 13; x += 0.5) for (let z = hole.green.z - 11; z < hole.green.z + 11; z += 0.5) if (T.sdGreen(x, z) < -0.8) mx = Math.max(mx, Math.hypot(...T.grad(x, z))); ok(mx < 0.08, `グリーンの最大の傾き ${f(mx * 100)}%（止まれる限度 8.7%）`);
  ok(hole.bunkers.every((b) => T.surface(b[0], b[1]) === S.SAND) && hole.water.every((b) => T.surface(hole.island ? b[0] - b[2] + 7 : b[0], b[1]) === S.WATER) && (!hole.sea || T.surface(hole.green.x / 2, T.cz(hole.green.x / 2) + hole.sea.side * (hole.sea.edge + 25)) === S.WATER), '池とバンカーの場所');
  const pin = hole.pins[0], P = { x: pin[0], z: pin[1] }; console.log(`  全長 ${f(dist(tee, P) / YD, 0)}yd 高低差 ${f(T.height(...pin) - tee.y)}m`);
  // 自動で 1 ホール回る（初心者モードと同じ計算）
  const scores = []; let worst = 0, putts = 0; const N = hole.no === 1 ? 24 : 8; for (let k = 0; k < N; k++) {
    const w = [Math.cos(k * 2.4) * (k % 7), Math.sin(k * 2.4) * (k % 7)], pn = hole.pins[k % hole.pins.length], q = { x: pn[0], z: pn[1] }, sim = new Sim(T, { wind: w, pin: pn }); let b = { ...tee }, n = 0; const er = (i) => Math.sin(k * 7.7 + i * 3.1) * 0.25;
    while (n < 12) { const ap = aimPoint(T, b, q), dir = Math.atan2(ap.z - b.z, ap.x - b.x), t1 = performance.now(), c = clubBySim(T, w, b, q, dir), s = { club: c.club, dir, range: puttRange(dist(b, q)) }; if (c.club === 'pt') putts++; s.power = c.power ?? powerFor(T, w, b, s, q); s.dir += windFix(T, w, pn, b, s); worst = Math.max(worst, performance.now() - t1); s.err = er(n) * (c.club === 'pt' ? 0.3 : 1); n++; const r = sim.run(shoot(T, b, s)); if (k === 0) console.log(`  ${n}打 ${CLUB[c.club].short} ${f(s.power * 100, 0)}% → ${r.holed ? 'カップイン' : r.end + ' 残り' + f(dist(r, q) / YD) + 'yd'}`); if (r.holed) break; if (r.end === S.WATER) { n++; continue; } if (r.end === S.OB) { n++; continue; } b = { x: r.x, y: r.y, z: r.z }; }
    scores.push(n); }
  const av = scores.reduce((a, b) => a + b) / N; ok(av < hole.par + 1.5 && av > hole.par - 1.5 && Math.max(...scores) < 12, `自動で${N}回: 平均${f(av, 2)}打（${Math.min(...scores)}〜${Math.max(...scores)}）パット平均${f(putts / N)}`); ok(worst < 900, `考える時間は最大 ${f(worst, 0)}ms`);
  // 最初の1打の安全さ・初めに選ばれるクラブ
  if (hole.par > 3) ok(clubByDistance(T, tee, P) === '1w', '距離で選ぶと最初はドライバー'); const a0 = aimPoint(T, tee, P), d0 = Math.atan2(a0.z, a0.x), full = new Sim(T, { pin }).run(shoot(T, tee, { club: '1w', power: 1, dir: d0 })); console.log(`  ドライバー100% 無風まっすぐ: ${full.end} x=${f(full.x)} z=${f(full.z)}`); if (hole.par > 3) ok([S.FAIR, S.SEMI, S.GREEN].includes(full.end) || (hole.no === 13 && full.end !== S.OB), 'まっすぐ打てばフェアウェイに残る');
  { const o = []; let ms = 0; for (const sk of RIVALS) { let sum = 0; const rn = rng(hole.no * 31 + 7); for (let k = 0; k < 6; k++) { let b = { ...tee }, n = 0; const w = [Math.cos(k) * k * 0.8, Math.sin(k) * k * 0.8]; while (n < hole.par * 2 + 2) { const t2 = performance.now(), r = cpuShot(T, w, b, P, sk, rn); ms = Math.max(ms, performance.now() - t2); n++; if (r.b.holed) break; if (r.b.end === S.WATER || r.b.end === S.OB) { n++; continue; } b = { x: r.b.x, y: r.b.y, z: r.b.z }; } sum += n; } o.push(sum / 6); } ok(o[2] < hole.par + 1.3 && o[0] < hole.par + 4.2, `ライバルの平均 ${o.map((v) => f(v)).join(' / ')}打 1打${f(ms, 0)}ms`); }
  // カップ
  const sim = new Sim(T, { pin }), put = (d, a, p) => { const b = { x: P.x + Math.cos(a) * d, z: P.z + Math.sin(a) * d }; b.y = T.height(b.x, b.z) + R; return sim.run(launch(b, { speed: rollSpeed(p), up: 0, dir: a + Math.PI, putt: true })); };
  ok(put(0.6, 0.4, 1).holed && put(0.6, 2.5, 1).holed, '60cm はまっすぐで入る'); ok(!put(1, 1, 14).holed, '強すぎると入らない');
}
{ // 決定性と、壊れた数が出ないこと
  if (PART !== 1) process.exit(ng ? 1 : 0); ok(new Terrain(RANGE.holes[0]).surface(0, 0) === S.TEE, '練習場'); const T = new Terrain(COURSES[0].holes[0]), tee = { x: 0, y: T.height(0, 0) + R, z: 0 }; let bad = 0, long = 0; for (let k = 0; k < 400; k++) { const s = { club: CLUB_LIST[k % CLUB_LIST.length].id, range: 20, power: 0.1 + (k % 10) / 10, dir: Math.sin(k) * 1.4, err: Math.sin(k * 3), top: Math.cos(k), curve: Math.sin(k * 5) }, w = [Math.sin(k) * 8, Math.cos(k * 2) * 8], a = new Sim(T, { wind: w, pin: [311, -6] }).run(shoot(T, tee, s)), b = new Sim(T, { wind: w, pin: [311, -6] }).run(shoot(T, tee, s)); if (a.x !== b.x || a.z !== b.z || !Number.isFinite(a.x + a.y + a.z) || (!a.end && !a.holed)) bad++; if (a.t > 45) long++; } ok(!bad && long < 4, `400通り打って、結果が毎回同じ・止まらない球なし（長引き${long}）`); }
process.exit(ng ? 1 : 0);
