// 体型の調整。体と服の全部品を同じ計算で動かすので、重ね着の順番が崩れない。
import * as THREE from 'three';
export const SHAPE = {
  female: { base: 164, height: [150, 180], bustY: 1.172, bustX: 0.05, hipY: 0.875, up: 0.022, down: 0.013, sway: true },
  male: { base: 178, height: [162, 195], bustY: 1.31, bustX: 0.068, hipY: 0.935, up: 0.009, down: 0.012, sway: false },
};
export const DEFAULT_SHAPE = { height: 0, bust: 0, hips: 0, sway: 0.5 }; // height: cm（0=標準）, bust/hips: -1〜1, sway: 0〜1
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lobe = (x, y) => { const r = x * x + y * y; return r < 1 ? (1 - r) * (1 - r) : 0; };
export function field(S, bust, hips, x, y, z, out) {
  out[0] = x; out[1] = y; out[2] = z; const a = Math.abs(x);
  if (bust && a < 0.17 && z > 0) {
    const Y = (y - S.bustY) / 0.088, l = lobe((x - S.bustX) / 0.088, Y), r = lobe((x + S.bustX) / 0.088, Y), w = (l + r) * ss(0, 0.06, z), k = bust > 0 ? bust * S.up : bust * S.down;
    out[2] += k * w; out[0] += k * 0.22 * (l - r) * ss(0, 0.06, z);
  }
  if (hips && a < 0.3) {
    const d = y - S.hipY, w = d > 0 ? 1 - ss(0, 0.13, d) : 1 - ss(0, 0.3, -d), q = w * (1 - ss(0.24, 0.3, a));
    out[0] += x * 0.09 * hips * q; out[2] -= hips * 0.019 * q * ss(0.01, -0.07, z) * (d > 0 ? 1 : 1 - ss(0.04, 0.2, -d));
  }
  return out;
}
export function deform(m, S, bust, hips) { // 初期姿勢の頂点と法線を作り直す
  const g = m.geometry, u = m.userData, key = bust + '|' + hips; if ((u.shape ?? '0|0') === key) return; u.shape = key;
  u.base ??= { p: g.attributes.position.array.slice(), n: g.attributes.normal.array.slice() };
  const P = g.attributes.position.array, N = g.attributes.normal.array, { p, n } = u.base, o = [0, 0, 0], q = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], e = 0.002, M = new THREE.Matrix3(), v = new THREE.Vector3();
  P.set(p); N.set(n);
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2]; field(S, bust, hips, x, y, z, o); if (o[0] === x && o[2] === z) continue;
    field(S, bust, hips, x + e, y, z, q[0]); field(S, bust, hips, x, y + e, z, q[1]); field(S, bust, hips, x, y, z + e, q[2]);
    M.set(...[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => (q[c][r] - o[r]) / e))).invert().transpose(); v.set(n[i], n[i + 1], n[i + 2]).applyMatrix3(M).normalize();
    P[i] = o[0]; P[i + 1] = o[1]; P[i + 2] = o[2]; N[i] = v.x; N[i + 1] = v.y; N[i + 2] = v.z;
  }
  g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
}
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
