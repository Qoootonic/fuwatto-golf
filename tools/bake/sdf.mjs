// 距離関数（SDF）の部品
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const len = Math.hypot;
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];

export const sphere = (c, r) => (x, y, z) => len(x - c[0], y - c[1], z - c[2]) - r;
export const ellipsoid = (c, r) => (x, y, z) => {
  const X = x - c[0], Y = y - c[1], Z = z - c[2];
  const k0 = len(X / r[0], Y / r[1], Z / r[2]), k1 = len(X / (r[0] * r[0]), Y / (r[1] * r[1]), Z / (r[2] * r[2]));
  return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};
export const capsule = (a, b, r1, r2 = r1) => {
  const d = sub(b, a), L = dot(d, d) || 1e-9;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = clamp((px * d[0] + py * d[1] + pz * d[2]) / L, 0, 1);
    return len(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - (r1 + (r2 - r1) * t);
  };
};
// 角丸の箱（中心・半径・軸: 列ベクトル）
export const box = (c, h, r = 0, ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) => (x, y, z) => {
  const p = [x - c[0], y - c[1], z - c[2]];
  const a = Math.abs(dot(p, ax[0])) - h[0] + r, b = Math.abs(dot(p, ax[1])) - h[1] + r, d = Math.abs(dot(p, ax[2])) - h[2] + r;
  return len(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r;
};

// なめらかな 1 次元補間（単調 3 次）
export function pchip(xs, ys) {
  const n = xs.length, m = new Array(n).fill(0), d = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
// Catmull-Rom（丸みを優先）
export function spline(xs, ys) {
  const n = xs.length, m = xs.map((_, i) => (i === 0 ? (ys[1] - ys[0]) / (xs[1] - xs[0]) : i === n - 1 ? (ys[n - 1] - ys[n - 2]) / (xs[n - 1] - xs[n - 2]) : (ys[i + 1] - ys[i - 1]) / (xs[i + 1] - xs[i - 1])));
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// 軸に沿って楕円断面を積んだ形。slices: [t, 半径u, 半径w, 中心u, 中心w]
export function loft({ o, axis, u, w, slices, n = 2 }) {
  const s = [...slices].sort((a, b) => a[0] - b[0]), xs = s.map((a) => a[0]);
  const f = [1, 2, 3, 4].map((k) => spline(xs, s.map((a) => a[k] ?? 0)));
  const N = 1024, t0 = xs[0], t1 = xs[xs.length - 1], T = f.map((g) => Float64Array.from({ length: N + 1 }, (_, i) => g(t0 + ((t1 - t0) * i) / N)));
  const at = (t) => { const q = clamp((t - t0) / (t1 - t0), 0, 1) * N, i = Math.min(q | 0, N - 1), k = q - i; return T.map((a) => a[i] + (a[i + 1] - a[i]) * k); };
  const d = (x, y, z, off = 0) => {
    const px = x - o[0], py = y - o[1], pz = z - o[2];
    const t = px * axis[0] + py * axis[1] + pz * axis[2];
    const q = clamp((t - t0) / (t1 - t0), 0, 1) * N, i = Math.min(q | 0, N - 1), k = q - i;
    const L = (a) => a[i] + (a[i + 1] - a[i]) * k;
    const ru = Math.max(L(T[0]) + off, 1e-4), rw = Math.max(L(T[1]) + off, 1e-4);
    const U = px * u[0] + py * u[1] + pz * u[2] - L(T[2]), W = px * w[0] + py * w[1] + pz * w[2] - L(T[3]);
    let k0, k1;
    if (n === 2) { k0 = len(U / ru, W / rw); k1 = len(U / (ru * ru), W / (rw * rw)); }
    else { const a = Math.abs(U / ru), b = Math.abs(W / rw); k0 = Math.pow(Math.pow(a, n) + Math.pow(b, n), 1 / n); k1 = len(U / (ru * ru), W / (rw * rw)) * (k0 / (len(U / ru, W / rw) || 1e-9)); }
    let D = k1 < 1e-6 ? -Math.min(ru, rw) : (k0 * (k0 - 1)) / k1;
    const e = Math.max(t0 - t, t - t1);
    if (off > 0 && e > 0) return len(Math.max(D + off, 0), e) - off; // 端も同じ厚みで膨らませる
    return e > 0 ? (D > 0 ? len(D, e) : e) : Math.max(D, e);
  };
  d.at = at; d.t0 = t0; d.t1 = t1;
  return d;
}

// 決まった乱数
export const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
