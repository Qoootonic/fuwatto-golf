// 持ち方・振り方の点検。実際の（着せ替え後の）メッシュを CPU で動かして調べる。
//  grip : 右手の握り中心とシャフト軸のずれ(m)
//  shaft: シャフトが体・服・帽子の三角形を貫いたか
//  arm  : ひじから先が胴・頭へ入り込んだ深さ(m)
import * as THREE from 'three';
import { CLUBS } from './clubspec.js';

const TORSO = ['hips', 'spine', 'chest', 'upperChest', 'head'], NA = 28, DY = 0.016;
function collect(ch) {
  const inv = new Map(); for (const [k, o] of Object.entries(ch.h.map)) if (o) inv.set(o, k);
  const out = [];
  ch.h.root.traverseVisible((m) => {
    if (!m.isSkinnedMesh || /^(hair|hand|glove)/.test(m.userData.name || m.name)) { if (!(m.isSkinnedMesh && /^(hand|glove)/.test(m.userData.name || m.name))) return; }
    const g = m.geometry, n = g.attributes.position.count, sk = m.skeleton, nm = sk.bones.map((b) => { let o = b; while (o && !inv.has(o)) o = o.parent; return o ? inv.get(o) : 'hips'; });
    const J = g.attributes.skinIndex, W = g.attributes.skinWeight, dom = new Array(n), P = new Float32Array(n * 3), I = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i), used = new Uint8Array(n); for (const i of I) used[i] = 1;
    const ji = new Uint16Array(n * 4), wt = new Float32Array(n * 4); for (let i = 0; i < n; i++) { let b = 0, bw = 0, s = 0; const sum = {}; for (let k = 0; k < 4; k++) { ji[i * 4 + k] = J.getComponent(i, k); const w = (wt[i * 4 + k] = W.getComponent(i, k)); s += w; const q = nm[ji[i * 4 + k]]; sum[q] = (sum[q] || 0) + w; if (sum[q] > bw) { bw = sum[q]; b = q; } } if (s) for (let k = 0; k < 4; k++) wt[i * 4 + k] /= s; dom[i] = b; }
    out.push({ m, n, I, used, dom, ji, wt, P, rest: g.attributes.position, hand: /^(hand|glove)/.test(m.userData.name || m.name), sk });
  });
  return out;
}
const mt = new THREE.Matrix4(), wm = new THREE.Matrix4();
function skin(o) {
  const { m, n, ji, wt, P, rest, sk, used } = o, B = sk.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(m.matrixWorld, mt.multiplyMatrices(m.bindMatrixInverse, wm.multiplyMatrices(b.matrixWorld, sk.boneInverses[i]))).multiply(m.bindMatrix).elements);
  for (let i = 0; i < n; i++) { if (!used[i]) continue; const x = rest.getX(i), y = rest.getY(i), z = rest.getZ(i); let X = 0, Y = 0, Z = 0; for (let k = 0; k < 4; k++) { const w = wt[i * 4 + k]; if (!w) continue; const e = B[ji[i * 4 + k]]; X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); } P[i * 3] = X; P[i * 3 + 1] = Y; P[i * 3 + 2] = Z; }
}
export function* checkClub(ch, id, N = 44, only) {
  const old = { club: ch.clubId, mode: ch.mode, t: ch.t }; if (ch.clubId !== id) ch.setClub(id, ch.colors?.[id]); ch.mode = 'swing'; const S = ch.sw.setup(id, CLUBS[id]), spec = S.spec, D = S.tracks.end, h = ch.h;
  const parts = collect(ch), rep = { id, club: spec.label, grip: 0, pull: 0, wrist: 0, clear: 9, clearT: 0, shaft: { hit: false, n: 0, t: 0, part: '' }, arm: { depth: 0, t: 0, part: '' }, headY: null };
  // 胴の断面表は構えの姿勢で作る（骨ごとの座標で保持）
  const tab = {}; const times = only ? [0, ...only] : [...new Set([...S.tracks.keys.map((k) => k.t), ...Array.from({ length: N }, (_, i) => (D * i) / (N - 1))])].sort((a, b) => a - b);
  const Binv = {}; const upd = () => { for (const b of TORSO) if (h.map[b]) { Binv[b] = new THREE.Matrix4().compose(h.p[b], h.q[b], new THREE.Vector3(1, 1, 1)).premultiply(h.root.matrixWorld).invert(); } };
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), pv = new THREE.Vector3(), tv = new THREE.Vector3(), qv = new THREE.Vector3();
  let first = true, now = false;
  for (const t of times) {
    ch.t = t; ch.update(0); ch.root.updateMatrixWorld(true); upd(); for (const p of parts) skin(p);
    if (first) { first = false; for (const p of parts) if (!p.hand) for (let i = 0; i < p.n; i++) { if (!p.used[i]) continue; const nm = p.dom[i]; if (!Binv[nm]) continue; v.fromArray(p.P, i * 3).applyMatrix4(Binv[nm]); const T = (tab[nm] ??= new Map()), k = Math.round(v.y / DY) * 100 + Math.floor(((Math.atan2(v.x, v.z) / Math.PI + 1) / 2) * NA) % NA, r = Math.hypot(v.x, v.z); if (!(T.get(k) >= r)) T.set(k, r); } }
    // 握り
    const cm = ch.club.matrixWorld; a.set(0, 0, 0).applyMatrix4(cm); b.set(0, -spec.L, 0).applyMatrix4(cm); d.copy(b).sub(a).normalize();
    v.copy(S.gr.c).applyQuaternion(h.q.rightHand).add(h.p.rightHand).applyMatrix4(h.root.matrixWorld).sub(a); rep.grip = Math.max(rep.grip, v.addScaledVector(d, -v.dot(d)).length()); rep.pull = Math.max(rep.pull, ch.sw.last?.pull || 0); rep.wrist = Math.max(rep.wrist, h.twist.left.wrist, h.twist.right.wrist);
    if (t === 0) { const H = ch.club.getObjectByName('head'); rep.headY = H.getWorldPosition(v).y; }
    // シャフト: 右手の先からヘッド手前まで
    const K = ch.scale || 1, s0 = a.clone().addScaledVector(d, (S.gr.at + 0.07) * K), L = (spec.L - S.gr.at - 0.07 - 0.03) * K;
    now = false; for (const p of parts) { if (p.hand || now) continue; const P = p.P, near = new Uint8Array(p.n);
      for (let i = 0; i < p.n; i++) { if (!p.used[i]) continue; const x = P[i * 3] - s0.x, y = P[i * 3 + 1] - s0.y, z = P[i * 3 + 2] - s0.z, u = Math.min(L, Math.max(0, x * d.x + y * d.y + z * d.z)), r2 = (x - d.x * u) ** 2 + (y - d.y * u) ** 2 + (z - d.z * u) ** 2; if (r2 < 0.0064) near[i] = r2 < 0.005 ** 2 ? 2 : 1; const cl = Math.sqrt(r2); if (cl < rep.clear) { rep.clear = cl; rep.clearT = t; } }
      for (let i = 0; i < p.I.length; i += 3) { const A = p.I[i], B = p.I[i + 1], C = p.I[i + 2]; if (!(near[A] && near[B] && near[C])) continue; let hit = near[A] === 2; if (!hit) { v.fromArray(P, A * 3); e1.fromArray(P, B * 3).sub(v); e2.fromArray(P, C * 3).sub(v); pv.crossVectors(d, e2); const det = e1.dot(pv); if (Math.abs(det) > 1e-12) { tv.copy(s0).sub(v); const u = tv.dot(pv) / det; if (u >= 0 && u <= 1) { qv.crossVectors(tv, e1); const w = d.dot(qv) / det; if (w >= 0 && u + w <= 1) { const q = e2.dot(qv) / det; hit = q > 0 && q < L; } } } } if (hit) { now = true; if (!rep.shaft.hit) rep.shaft = { hit: true, n: 0, t, part: (p.m.userData.name || p.m.name) + '/' + p.dom[A] }; rep.shaft.n++; rep.shaft.last = t; break; } } }
    // 腕と胴・頭
    for (const p of parts) for (let i = 0; i < p.n; i += 3) { if (!p.used[i] || !/LowerArm|Hand|Thumb|Index|Middle|Ring|Little/.test(p.dom[i])) continue; for (const nm in tab) { v.fromArray(p.P, i * 3).applyMatrix4(Binv[nm]); const r = tab[nm].get(Math.round(v.y / DY) * 100 + Math.floor(((Math.atan2(v.x, v.z) / Math.PI + 1) / 2) * NA) % NA); if (r === undefined) continue; const dp = r - Math.hypot(v.x, v.z); if (dp > rep.arm.depth) rep.arm = { depth: dp, t, part: p.dom[i] + '→' + nm }; } }
    yield t / D;
  }
  if (old.club !== id) ch.setClub(old.club, ch.colors?.[old.club]); ch.mode = old.mode; ch.t = old.t; ch.warp = true; ch.update(0); return rep;
}
// ── 自動で直す ── 当たった瞬間のまわりだけ手元とシャフトをずらす案をためし、当たらなくなるいちばん小さな直しを選ぶ
export const NG = { arm: 0.012, grip: 0.008 };
export const good = (r) => !r.shaft.hit && r.arm.depth <= NG.arm && r.grip <= NG.grip;
const score = (r) => r.shaft.n + Math.max(0, r.arm.depth - NG.arm) * 120 + Math.max(0, r.grip - NG.grip) * 200 + (r.shaft.hit ? 0.5 : 0);
export function* fixClub(ch, id, rep) {
  const spec = CLUBS[id], put = spec.clip === 'putt', all = () => ({ ...(ch.fit || {}) }), get = () => all()[id] || { g: 0, n: [] }, put1 = (f) => { const o = all(); if (f.g || f.n.length) o[id] = f; else delete o[id]; ch.setFit(o); }; const old = { club: ch.clubId, mode: ch.mode, t: ch.t }; ch.setClub(id, ch.colors?.[id]); let best = rep, keep = get();
  for (let round = 0; round < 6 && !good(best); round++) {
    const S = ch.sw.setup(id, spec), T = S.tracks, D = T.end, hit = put ? 0 : T.keys.find((k) => k.n === 'インパクト').t, t0 = best.shaft.hit ? (best.shaft.t + best.shaft.last) / 2 : best.arm.depth > NG.arm ? best.arm.t : D, near = put || t0 < 0.2 || Math.abs(t0 - hit) < 0.1, w = 0.16 + (best.shaft.hit ? (best.shaft.last - best.shaft.t) * 0.6 : 0.06), C = [];
    for (const g of [0.03, 0.06, 0.1]) if (keep.g + g <= 0.25) C.push({ g: +(keep.g + g).toFixed(3), n: keep.n });
    if (!near) { ch.t = t0; ch.mode = 'swing'; ch.update(0); const f = new THREE.Vector3(0, 0, 1).applyQuaternion(ch.h.q.upperChest).setY(0).normalize(), U = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3().crossVectors(U, f), dirs = [f, U, s, s.clone().negate(), f.clone().add(U).normalize(), f.clone().addScaledVector(s, 1).normalize(), f.clone().addScaledVector(s, -1).normalize()]; const add = (v, m, da, dp) => C.push({ g: keep.g, n: [...keep.n, [t0, w, v.x * m, v.y * m, v.z * m, da, dp].map((q) => +q.toFixed(4))] });
      for (const m of [0.025, 0.05, 0.08]) for (const v of dirs) add(v, m, 0, 0); for (const q of [0.12, 0.25]) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(f, best.shaft.hit ? 0.02 : 0, i * q, j * q); }
    const only = [...new Set([best.shaft.hit ? best.shaft.t : t0, best.shaft.hit ? best.shaft.last : t0, best.arm.t, ...[-0.14, -0.07, 0, 0.07, 0.14].map((d) => Math.min(D, Math.max(0, t0 + d)))])].sort((a, b) => a - b), R = [];
    for (let i = 0; i < C.length; i++) { put1(C[i]); const r = checkSync(ch, id, 0, only); R.push([score(r) + i * 1e-4, C[i]]); yield { round, k: i / C.length }; }
    R.sort((a, b) => a[0] - b[0]); let up = false; for (const [, f] of R.slice(0, 4)) { put1(f); const g = checkClub(ch, id); let r; while (!(r = g.next()).done) if (Math.random() < 0.2) yield { round, k: 1 }; if (score(r.value) < score(best) - 1e-3) { best = r.value; keep = f; up = true; if (good(best)) break; } }
    put1(keep); if (!up) break;
  }
  put1(keep); if (old.club !== id) ch.setClub(old.club, ch.colors?.[old.club]); ch.mode = old.mode; ch.t = old.t; ch.warp = true; ch.update(0); return best;
}
export function checkSync(ch, id, N, only) { const g = checkClub(ch, id, N, only); let r; while (!(r = g.next()).done); return r.value; }
