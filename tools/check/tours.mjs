// トーナメントの点検: コースとホールの数・名前、ほかの選手の成績の範囲、続けても同じ順位になるか
import { COURSES, PLANS, courseOf } from '../../src/game/data/courses.js';
import { TOURS, board, scoreOf } from '../../src/game/data/tours.js';
let ng = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) ng++; }, names = COURSES.flatMap((c) => c.holes.map((h) => h.name));
ok(names.length === COURSES.length * 18 && new Set(names).size === names.length, `${COURSES.length}コース・${names.length}ホール。名前はすべて別`);
for (const c of COURSES) ok(c.holes.every((h, i) => h.no === i + 1) && c.holes.reduce((a, h) => a + h.par, 0) === 72, `${c.name} 1〜18番・PAR72`);
for (const t of TOURS) {
  const H = PLANS[t.kind].holes, P = H.map((n) => courseOf(t.course).holes[n - 1].par), first = [], fifth = [], last = []; let same = true, range = true;
  for (let s = 0; s < 400; s++) { const me = P.map((p) => p + 9), L = board(t, s, H, P, me).filter((r) => r.i >= 0); first.push(L[0].d); fifth.push(L[4].d); last.push(L[14].d); same &&= JSON.stringify(board(t, s, H, P, me)) === JSON.stringify(board(t, s, H, P, me)); H.forEach((h, k) => { for (let i = 0; i < 15; i++) { const v = scoreOf(t, s, i, h, P[k]); if (!(v >= 1 && v <= P[k] + 4)) range = false; } }); }
  const m = (a) => [...a].sort((x, y) => x - y)[200]; ok(same && range && m(first) >= -H.length && m(fifth) - m(first) >= 1, `${t.name} 優勝 ${m(first)} / 5位 ${m(fifth)} / 最下位 ${m(last)}（パーとの差のまん中の値）`);
}
console.log(ng ? '不合格があります' : 'すべて合格'); process.exit(ng ? 1 : 0);
