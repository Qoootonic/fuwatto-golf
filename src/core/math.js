import { Quaternion, Vector3, Matrix4 } from 'three';
export const D2R = Math.PI / 180;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const AX = { x: V(1, 0, 0), y: V(0, 1, 0), z: V(0, 0, 1) };
export const rot = (axis, a) => new Quaternion().setFromAxisAngle(axis, a);
export const euler = (rx, ry, rz) => rot(AX.x, rx).multiply(rot(AX.z, rz)).multiply(rot(AX.y, ry)); // 傾き→側屈→回旋
const m = new Matrix4();
export const basis = (x, y, z) => new Quaternion().setFromRotationMatrix(m.makeBasis(x, y, z));
export const arc = (a, b) => new Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
// q を「軸まわりのひねり」と残りに分け、ひねり角を返す
export function twistAngle(q, axis) { const d = q.x * axis.x + q.y * axis.y + q.z * axis.z; let a = 2 * Math.atan2(d, q.w); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; return a; }
// 行き過ぎない 3 次補間（単調）
export function pchip(xs, ys) {
  const n = xs.length, s = new Array(n).fill(0), d = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 1; i < n - 1; i++) { const h0 = xs[i] - xs[i - 1], h1 = xs[i + 1] - xs[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; s[i] = d[i - 1] * d[i] <= 0 ? 0 : (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * s[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * s[i + 1];
  };
}
