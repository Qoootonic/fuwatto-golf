// npm run check:putts … パターゴルフの点検。形・名前・仕かけと、ためし打ちで「パー以内で入る道」があるかを調べる
import { PUTTS } from '../../src/game/data/putts.js';
import { COURSES } from '../../src/game/data/courses.js';
import { PuttTerrain } from '../../src/game/putt.js';
import { Sim, launch, rollSpeed, R, CUP } from '../../src/game/physics.js';
import { S } from '../../src/game/terrain.js';
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('✗ ' + t); } }, PART = process.argv[2];
if (PART == null) { const { spawn } = await import('node:child_process'); const rs = await Promise.all(PUTTS.map((c) => new Promise((res) => { const q = spawn(process.execPath, [new URL(import.meta.url).pathname, c.id]); let o = ''; q.stdout.on('data', (d) => (o += d)); q.stderr.on('data', (d) => (o += d)); q.on('close', (x) => res({ o, x })); })));
  for (const q of rs) { console.log(q.o.trim()); if (q.x) bad++; } const N = [...PUTTS, ...COURSES].flatMap((c) => c.holes.map((h) => h.name)); ok(new Set(N).size === N.length, '名前がかぶっている: ' + N.filter((n, i) => N.indexOf(n) !== i)); console.log(bad ? '不合格があります' : `すべて合格（${PUTTS.length}コース・${PUTTS.length * 9}ホール）`); process.exit(bad ? 1 : 0); }
const C = PUTTS.find((c) => c.id === PART), t0 = performance.now(), T = new PuttTerrain(C.holes[0], C); console.log(`── ${C.name} 格子${T.nx}×${T.nz} 木${T.trees.length} ${(performance.now() - t0).toFixed(0)}ms`); ok(C.holes.length === 9 && C.holes.every((h, i) => h.no === i + 1), '9 ホール');
for (const h of C.holes) {
  const H = T.select(h.no), l = T.lane, [a, b, c, d] = l.bb; ok(c - a < 21 && d - b < 13.5, `${h.no}番 庭の区画に入らない ${(c - a).toFixed(1)}×${(d - b).toFixed(1)}`); ok(T.surface(H.tee.x, H.tee.z) === S.GREEN && T.surface(...H.pins[0]) === S.GREEN && l.sd(0, 0) < -0.4 && l.sd(...h.pin) < -0.3, `${h.no}番 打つ所かカップが道の外`);
  const g = Math.hypot(...T.grad(...H.pins[0])); ok(g < 0.06, `${h.no}番 カップの傾き ${(g * 100).toFixed(1)}%`); const way = T.way(H.tee.x, H.tee.z); ok(way < 60, `${h.no}番 道がつながっていない`);
  // ためし打ち: 1 打ごとに、向き×強さ×時刻を試し、カップへの道のりがいちばん短くなるものを選ぶ
  let L = [{ x: H.tee.x, z: H.tee.z, w: way }], n = 0, wet = 0, all = 0, ace = 0, long = 0; const near = 1 + CUP; while (n < h.par + 2) { n++; const N = []; let done = false; for (const p of L) { const q = T.guide(p), d0 = Math.atan2(q.z - p.z, q.x - p.x); for (let i = -9; i <= 9 && !done; i++) for (const k of [0.35, 0.6, 0.85, 1.05, 1.3, 1.7, 2.3, 3]) for (const clock of l.slide.length || l.mill.length ? [0.4, 1.7] : [0]) { const s = new Sim(T, { pin: H.pins[0], clock }), b = launch({ x: p.x, y: T.height(p.x, p.z) + R, z: p.z }, { speed: rollSpeed(Math.min(30, Math.max(0.6, p.w * k))), up: 0, dir: d0 + i * (n === 1 ? 0.035 : 0.045), putt: true }); s.run(b, null); all++; if (b.t > 30) long++; if (!Number.isFinite(b.x) || (!b.holed && b.end !== S.WATER && l.sd(...T.local(l, b.x, b.z)) > 0.01)) ok(false, `${h.no}番 球がかべの外に出た`); if (b.holed) { if (n === 1) ace++; done = true; if (n > 1) break; continue; } if (b.end === S.WATER) { wet++; continue; } N.push({ x: b.x, z: b.z, w: T.way(b.x, b.z) }); } if (done) break; } if (done) break; L = N.sort((x, y) => x.w - y.w).filter((x, i, A) => i === 0 || Math.hypot(x.x - A[0].x, x.z - A[0].z) > 0.5).slice(0, 2); }
  ok(n <= h.par, `${h.no}番 ${h.name}: ためし打ちで ${n} 打（PAR ${h.par}）`); ok(long < all * 0.1, `${h.no}番 止まらない球が多い ${long}/${all}`); console.log(`  ${h.no}番 ${h.name} PAR${h.par} 道のり${way.toFixed(1)}m 最短${n}打 1打で入る ${ace}/304 池${Math.round((wet / all) * 100)}%`);
}
console.log(`${((performance.now() - t0) / 1000).toFixed(0)}秒`); process.exit(bad ? 1 : 0);
