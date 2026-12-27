// ミニゲーム（ニアピン・ドラコン・的当て）。点数の決まりと、的当ての的・風船
import * as THREE from 'three';
import { S } from './terrain.js';
import { YD } from './physics.js';
import { COURSES } from './data/courses.js';
import { tint, one } from './homeset.js';
const pick = (L) => L[(Math.random() * L.length) | 0], shuffle = (L) => { for (let i = L.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [L[i], L[j]] = [L[j], L[i]]; } return L; };
// shots: 球の数 / unit: 記録の単位 / good: この点（ヤード）で上出来 / coin: 点数 1 あたりのコイン
export const GAMES = {
  near: { name: 'ニアピン', icon: 'flag', shots: 5, unit: '点', good: 350, coin: 0.5, note: '短いホールを5つ、1打ずつ。ピンに近いほど高得点', how: 'ピンに近いほど高い点。カップインなら200点' },
  drive: { name: 'ドラコン', icon: 'go', shots: 3, unit: 'ヤード', good: 240, coin: 0.6, note: '3球打って、いちばん遠い1球で競う', how: 'フェアウェイに止まった球だけが記録になります' },
  target: { name: '的当て', icon: 'range', shots: 6, unit: '点', good: 500, coin: 0.25, note: '6球で的と風船をねらう。旗の立つ的は点が2倍', how: '旗の立っている的は点が2倍。風船に当ててもOK' },
};
// 打つホールを決める。course を渡すと、そのコースのホールだけ
// ドラコンに使えるホールか: ティーから to m まで、まっすぐ打ったときのフェアウェイの余り（m）
export const straight = (h, to = 205) => { const P = h.path; if (!P) return 99; const E = P.reduce((a, b) => (Math.abs(Math.hypot(b[0], b[1]) - to) < Math.abs(Math.hypot(a[0], a[1]) - to) ? b : a)), l = Math.hypot(E[0], E[1]), c = E[0] / l, s = E[1] / l; let m = 99; for (const p of P) { const u = p[0] * c + p[1] * s; if (u > 150 && u < to + 5 && p[3] >= 2) m = Math.min(m, p[3] - Math.abs(p[1] * c - p[0] * s)); } return m; };
export function shotList(kind, course) {
  const G = GAMES[kind], P = (course ? COURSES.filter((c) => c.id === course) : COURSES).flatMap((c) => c.holes.map((h) => ({ c: c.id, no: h.no, par: h.par, h }))); if (kind === 'target') return Array.from({ length: G.shots }, () => ({ c: 'range', no: 0 }));
  if (kind === 'drive') { const h = pick(P.filter((q) => q.par === 5 && straight(q.h) > 4)); return Array.from({ length: G.shots }, () => ({ c: h.c, no: h.no, par: h.par })); } const L = shuffle(P.filter((q) => q.par === 3)); return Array.from({ length: G.shots }, (_, i) => ({ c: L[i % L.length].c, no: L[i % L.length].no, par: 3 }));
}
// 1 球の点数。b は止まった球、d はピンまでの m、yd は打ち出しからのヤード → { p: 点, t: ひとこと }
export function scoreShot(kind, b, d, yd, set) {
  if (kind === 'target') { const r = set.score(b); return { p: r.p, t: r.t || (r.p ? '' : '的の外…') }; }
  if (!b.holed && (b.end === S.WATER || b.end === S.OB)) return { p: 0, t: b.end === S.WATER ? '池ポチャ… 0点' : 'OB… 0点' };
  if (kind === 'drive') { const ok = [S.FAIR, S.SEMI, S.GREEN].includes(b.end), p = Math.round(yd * 10) / 10; return ok ? { p, t: `${p.toFixed(1)}ヤード!` } : { p: 0, t: `${Math.round(yd)}ヤード… フェアウェイの外` }; }
  if (b.holed) return { p: 200, t: 'カップイン! 200点' }; const p = b.end === S.GREEN ? Math.max(20, Math.round(105 - d * 6)) : Math.max(0, Math.round(30 - d)); return { p, t: `${d.toFixed(1)}m　${p}点` };
}
export const sumOf = (kind, pts) => (kind === 'drive' ? Math.max(0, ...pts) : pts.reduce((a, b) => a + b, 0)), show = (kind, v) => (kind === 'drive' ? v.toFixed(1) : String(v)) + GAMES[kind].unit;
// ── 的当ての的と風船 ──
const RING = [[1.6, 100, '#ffd23c'], [3.6, 60, '#ff4f5f'], [6, 30, '#ffffff'], [8, 15, '#2f8bff']];
export class TargetSet {
  constructor(scene, T, tee) {
    this.T = T; this.scene = scene; this.g = new THREE.Group(); this.add = 0; this.n = 0; let a = Math.random() < 0.5 ? -1 : 1; this.at = shuffle([62, 96, 130, 164, 198, 232].map((yd) => { a = -a; const x = tee.x + (yd + (Math.random() - 0.5) * 12) * YD; return { x, z: a * (4 + Math.random() * 11) }; }));
    const L = []; for (const t of this.at) { let r0 = 0; for (const [r1, , c] of RING) { const g = new THREE.RingGeometry(r0, r1, 56, Math.max(1, Math.ceil((r1 - r0) / 0.6))).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + t.x, z = p.getZ(i) + t.z; p.setXYZ(i, x, T.height(x, z) + 0.05, z); } L.push(tint(g, c)); r0 = r1; } } const m = one(L, { roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); m.castShadow = false; this.g.add(m);
    const C = ['#ff5f8f', '#4cb4ff', '#6fd36a', '#b48cff', '#ff9a3a']; this.b = Array.from({ length: 9 }, (_, i) => { const gold = i % 4 === 3, x = tee.x + (45 + i * 17 + Math.random() * 10) * YD, z = (Math.random() * 2 - 1) * 13, r = gold ? 1.1 : 1.35, c = gold ? '#ffd23c' : C[i % 5], m = one([tint(new THREE.SphereGeometry(r, 24, 18).scale(1, 1.16, 1), c), tint(new THREE.ConeGeometry(r * 0.16, r * 0.2, 12).translate(0, -r * 1.2, 0), c), tint(new THREE.CylinderGeometry(0.02, 0.02, 2.4, 5).translate(0, -r * 1.2 - 1.2, 0), '#ffffff')], { roughness: 0.25 }); m.position.set(x, T.height(x, z) + 7 + Math.random() * 13, z); this.g.add(m); return { m, r: r + 0.35, gold, y: m.position.y, k: Math.random() * 6 }; }); scene.add(this.g);
  }
  start(i) { this.now = this.at[i % this.at.length]; this.add = 0; this.n = 0; }
  update(t) { for (const q of this.b) if (q.m) q.m.position.y = q.y + Math.sin(t * 1.1 + q.k) * 0.5; }
  hit(ox, oy, oz, b) { for (const q of this.b) { if (!q.m) continue; const p = q.m.position, dx = b.x - ox, dy = b.y - oy, dz = b.z - oz, l = dx * dx + dy * dy + dz * dz || 1, u = Math.min(1, Math.max(0, ((p.x - ox) * dx + (p.y - oy) * dy + (p.z - oz) * dz) / l)); if (Math.hypot(ox + dx * u - p.x, oy + dy * u - p.y, oz + dz * u - p.z) > q.r) continue; const at = p.clone(), v = q.gold ? 100 : 40; this.g.remove(q.m); q.m.geometry.dispose(); q.m = null; this.add += v; this.n++; return { at, v, gold: q.gold }; } return null; }
  score(b) { let p = 0, t = ''; if (!b.holed && b.end !== S.WATER && b.end !== S.OB) for (const q of this.at) { const d = Math.hypot(b.x - q.x, b.z - q.z), r = RING.find(([r]) => d < r); if (r) { const k = q === this.now ? 2 : 1; p = r[1] * k; t = `${r[1] === 100 ? 'ど真ん中! ' : ''}${p}点${k > 1 ? '（2倍）' : ''}`; } } const w = this.add; return { p: p + w, t: w ? (p ? `${t}＋風船${w}点` : `風船 ${w}点`) : t }; }
  dispose() { this.scene.remove(this.g); this.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); }
}
