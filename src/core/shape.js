// 体型の調整。体と服の全部品を同じ計算で動かすので、重ね着の順番が崩れない。
import * as THREE from 'three';
export const SHAPE = {
  female: { wide: 1, base: 164, height: [150, 180], bustY: 1.172, bustX: 0.05, up: 0.022, down: 0.013, sway: true, hipY: 0.88, gluteX: 0.064, crotch: 0.8, waist: 1.04, neck: [1.24, 1.32], ankle: [0.16, 0.08], legX: 0.077, arm: [0.133, 1.283, -0.018], armL: 0.467, armR: 0.056 },
  male: { wide: 0.66, base: 178, height: [162, 195], bustY: 1.31, bustX: 0.068, up: 0.009, down: 0.012, sway: false, hipY: 0.94, gluteX: 0.068, crotch: 0.86, waist: 1.12, neck: [1.35, 1.44], ankle: [0.18, 0.09], legX: 0.09, arm: null, armL: 0, armR: 0.078 },
};
export const DEFAULT_SHAPE = { height: 0, build: 0, waist: 0, bust: 0, hips: 0, legs: 0, arms: 0, sway: 0.5 }; // height: cm（0=標準）, sway: 0〜1, ほかは -1〜1
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lobe = (x, y) => { const r = x * x + y * y; return r < 1 ? (1 - r) * (1 - r) : 0; };
const bell = (x) => Math.exp(-x * x);
const AX = Math.cos((50 * Math.PI) / 180), AY = Math.sin((50 * Math.PI) / 180);
export function field(S, s, x, y, z, out) {
  out[0] = x; out[1] = y; out[2] = z; const a = Math.abs(x), sg = x < 0 ? -1 : 1, { bust = 0, hips = 0, build = 0, waist: wst = 0 } = s, lim1 = (v) => { const q = Math.max(-1, Math.min(1, v)); return q > 0 ? q : q * 0.75; }, kl = lim1(build + (s.legs || 0)), ka = lim1(build + (s.arms || 0));
  // 腕らしさ: 肩から手首へ向かう軸との位置関係で決める
  const O = S.arm, dx = a - O[0], dy = y - O[1], t = dx * AX - dy * AY, u = dx * AY + dy * AX, lim = S.armR + 0.35 * Math.max(0, t - 0.04), arm = t > 0 ? ss(0, 0.07, t) * ss(lim + 0.05, lim - 0.01, -u) : 0;
  if (wst && arm < 1) { const w = 1 + 0.12 * (wst > 0 ? wst * (1 - Math.max(0, build)) : wst) * bell((y - S.waist) / 0.085) * (1 - arm); out[0] *= w; out[2] += (w - 1) * 0.7 * z; }
  if (build || kl || ka) {
    const k = lim1(build), body = (1 - arm) * ss(S.neck[1], S.neck[0], y);
    if (body > 0) { // 胴は中心から、脚は脚の軸から太くする
      const leg = ss(S.crotch + 0.07, S.crotch - 0.05, y), foot = ss(S.ankle[1], S.ankle[0], y), d = a - S.legX, waist = 1 + 0.35 * bell((y - S.waist) / 0.09), td = 0.095 * waist * S.wide * (1 - 0.5 * ss(S.waist + 0.05, S.bustY, y)); // 厚みはお腹まわり中心
      const tx = a * 0.1 * waist * S.wide, lx = d > 0 ? d * 0.15 : d * 0.15 * ss(0.004, 0.05, a);
      out[0] += sg * body * foot * (k * tx * (1 - leg) + kl * (lx + 0.004 * ss(0.02, 0.09, a)) * leg); out[2] += body * foot * z * (k * td * (1 - leg) + kl * 0.15 * leg);
    }
    if (arm > 0) { const w = arm * ss(S.armL - 0.005, S.armL - 0.08, t) * (0.17 - 0.09 * ss(0.16, 0.28, t)) * ka; out[0] += sg * u * AY * w; out[1] += u * AX * w; out[2] += (z - O[2]) * w; }
  }
  if (bust && a < 0.17 && z > 0) {
    const Y = (y - S.bustY) / 0.088, l = lobe((x - S.bustX) / 0.088, Y), r = lobe((x + S.bustX) / 0.088, Y), w = (l + r) * ss(0, 0.06, z), k = bust > 0 ? bust * S.up * (S.sway ? 1 : 1 - 0.45 * Math.max(0, build)) : bust * S.down; // 男性は体の厚みと胸板が重なりすぎないようにする
    out[2] += k * w; out[0] += k * 0.22 * (l - r) * ss(0, 0.06, z);
  }
  if (hips && arm < 1) { // 腰幅は太ももまでなだらかに、後ろは左右それぞれの丸みとしてふくらませる
    const d = y - S.hipY, k = hips * (1 - arm), side = bell(d / (d > 0 ? 0.085 : 0.15)), back = bell(d / (d > 0 ? 0.07 : 0.085)), g = (v) => bell((x - v) / 0.075);
    out[0] += k * x * 0.085 * side; out[2] -= k * 0.0185 * back * Math.min(1.08, g(S.gluteX) + g(-S.gluteX)) * ss(0.045, -0.095, z);
    out[2] += k * z * 0.03 * side;
  }
  return out;
}
function headField(cy, F, x, y, z, out) {
  const h = y - cy, front = ss(-0.03, 0.03, z), under = h < 0.012 ? ss(0.035, 0.07, z) : Math.max(ss(0.035, 0.07, z), ss(0.012, 0.035, h)), low = ss(0.075, 0.015, h) * ss(-0.03, -0.004, h) * front * under;
  out[0] = x * (1 + (F.jaw || 0) * 1.6 * low); out[1] = y - (F.chin || 0) * ss(0.035, 0.0, h) * ss(-0.03, -0.006, h) * front * under;
  out[0] += Math.sign(x) * (F.cheek || 0) * lobe((Math.abs(x) - 0.055) / 0.035, (h - 0.055) / 0.035) * front; out[2] = z; return out;
}
const morph = (m, key, f) => { // 初期姿勢の頂点と法線を作り直す
  const g = m.geometry, u = m.userData; if ((u.shape ?? '') === key) return; u.shape = key;
  u.base ??= { p: g.attributes.position.array.slice(), n: g.attributes.normal.array.slice() };
  const P = g.attributes.position.array, N = g.attributes.normal.array, { p, n } = u.base, o = [0, 0, 0], q = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], e = 0.002, M = new THREE.Matrix3(), v = new THREE.Vector3();
  P.set(p); N.set(n);
  if (key) for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2]; f(x, y, z, o); if (o[0] === x && o[1] === y && o[2] === z) continue;
    f(x + e, y, z, q[0]); f(x, y + e, z, q[1]); f(x, y, z + e, q[2]);
    M.set((q[0][0] - o[0]) / e, (q[1][0] - o[0]) / e, (q[2][0] - o[0]) / e, (q[0][1] - o[1]) / e, (q[1][1] - o[1]) / e, (q[2][1] - o[1]) / e, (q[0][2] - o[2]) / e, (q[1][2] - o[2]) / e, (q[2][2] - o[2]) / e).invert().transpose(); v.set(n[i], n[i + 1], n[i + 2]).applyMatrix3(M).normalize();
    P[i] = o[0]; P[i + 1] = o[1]; P[i + 2] = o[2]; N[i] = v.x; N[i + 1] = v.y; N[i + 2] = v.z;
  }
  g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
};
const DK = ['bust', 'hips', 'build', 'waist', 'legs', 'arms'];
export const deform = (m, S, s) => morph(m, DK.some((k) => s[k]) ? DK.map((k) => s[k]).join() : '', (x, y, z, o) => field(S, s, x, y, z, o));
export const deformHead = (m, cy, F) => morph(m, F.jaw || F.chin || F.cheek ? [F.jaw, F.chin, F.cheek].join() : '', (x, y, z, o) => headField(cy, F, x, y, z, o));
// 動きに少し遅れてついてくる点。結果は体の向きから見たずれ（上限つき）
export class Follow {
  constructor(hz, damp, max) { this.k = (2 * Math.PI * hz) ** 2; this.c = 2 * damp * 2 * Math.PI * hz; this.max = max; this.p = null; this.v = new THREE.Vector3(); this.out = new THREE.Vector3(); this.d = new THREE.Vector3(); }
  reset() { this.p = null; this.out.set(0, 0, 0); }
  step(dt, anchor, q, gain = 1) {
    if (!this.p) { this.p = anchor.clone(); this.a = anchor.clone(); this.v.set(0, 0, 0); return this.out.set(0, 0, 0); }
    if (dt <= 0) return this.out; const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, t = new THREE.Vector3();
    for (let i = 1; i <= n; i++) { t.lerpVectors(this.a, anchor, i / n); this.d.copy(t).sub(this.p); if (this.d.length() > this.max * 4) this.p.copy(t).addScaledVector(this.d.normalize(), -this.max * 4), this.d.copy(t).sub(this.p); this.v.addScaledVector(this.d, this.k * h).multiplyScalar(Math.exp(-this.c * h)); this.p.addScaledVector(this.v, h); }
    this.a.copy(anchor); this.out.copy(this.p).sub(anchor); const l = this.out.length(); if (l > 1e-7) this.out.multiplyScalar((Math.tanh(l / this.max) * this.max * gain) / l);
    return this.out.applyQuaternion(q.clone().invert());
  }
}
