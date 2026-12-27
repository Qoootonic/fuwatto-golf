// ホールのデータから地形を作る。絵と物理の両方が、同じ格子を読む（ボールが浮いたり埋まったりしない）
import { clamp, lerp, smooth, pchip } from '../core/math.js';
import { THEMES } from './data/themes.js';
export const S = { FAIR: 'fairway', SEMI: 'semi', ROUGH: 'rough', SAND: 'bunker', GREEN: 'green', TEE: 'tee', WATER: 'water', OB: 'ob' };
export const LABEL = { fairway: 'フェアウェイ', semi: 'セミラフ', rough: 'ラフ', bunker: 'バンカー', green: 'グリーン', tee: 'ティー', water: '池', ob: 'OB' };
const hash = (x, y, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), a), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b) * 2 - 1; }
export const rng = (s) => () => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
const blob = (x, z, [cx, cz, rx, rz, a = 0], wob = 0.12, s = 1) => { const c = Math.cos(a), n = Math.sin(a), dx = x - cx, dz = z - cz, u = (dx * c + dz * n) / rx, v = (-dx * n + dz * c) / rz, k = Math.hypot(u, v), t = Math.atan2(v, u); return (k - 1 - wob * (Math.sin(t * 2 + s) * 0.6 + Math.sin(t * 3 + s * 2.3) * 0.5)) * Math.min(rx, rz); };

export class Terrain {
  constructor(hole) {
    this.init(hole); const nx = this.X.length, nz = this.Z.length; this.nx = nx; this.nz = nz; this.H = new Float32Array(nx * nz); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) this.H[i * nz + j] = this.make(this.X[i], this.Z[j]);
    this.N = new Float32Array(nx * nz * 2); const e = 0.4; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = this.X[i], z = this.Z[j]; this.N[(i * nz + j) * 2] = (this.make(x + e, z) - this.make(x - e, z)) / (2 * e); this.N[(i * nz + j) * 2 + 1] = (this.make(x, z + e) - this.make(x, z - e)) / (2 * e); }
    // 逆引き表
    this.ix = this.lut(this.X); this.iz = this.lut(this.Z); this.plant();
  }
  init(hole) { // 広さと格子の線
    this.hole = hole; const L = hole.line, X = L.map((p) => p[0]); this.cz = pchip(X, L.map((p) => p[1])); this.ch = pchip(X, L.map((p) => p[2])); this.cw = pchip(X, L.map((p) => p[3]));
    const T = hole.tee, G = hole.green; this.x0 = X[0] - 10; this.x1 = X.at(-1); this.z0 = -110; this.z1 = 110;
    // グリーンのまわりだけ細かい格子
    const axis = (a, b, f) => { const o = [a]; while (o.at(-1) < b) o.push(o.at(-1) + f(o.at(-1))); return new Float64Array(o); }, near = (v, c, r) => Math.max(0, Math.abs(v - c) - r);
    this.X = axis(this.x0, this.x1, (x) => Math.min(3, 0.5 + near(x, G.x, G.rx + 3) * 0.12, 0.9 + near(x, T.x, 9) * 0.12)); this.Z = axis(this.z0, this.z1, (z) => Math.min(4, 0.5 + near(z, G.z, G.rz + 3) * 0.1, 1.2 + near(z, 4, 34) * 0.08));
  }
  lut(A) { const n = Math.ceil((A.at(-1) - A[0]) * 4) + 2, t = new Uint16Array(n); let k = 0; for (let i = 0; i < n; i++) { const v = A[0] + i / 4; while (k < A.length - 2 && A[k + 1] <= v) k++; t[i] = k; } return t; }
  // ── 境目までの距離（内側が負） ──
  sdGreen(x, z) { const G = this.hole.green; return blob(x, z, [G.x, G.z, G.rx, G.rz, 0], 0.09, 2); }
  sdTee(x, z) { const T = this.hole.tee, dx = Math.abs(x - T.x) - T.rx + 1.5, dz = Math.abs(z - T.z) - T.rz + 1.5; return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - 1.5; }
  sdFair(x, z) { const w = this.cw(clamp(x, this.x0, this.x1)); return Math.max(Math.abs(z - this.cz(x)) - w - noise(x / 17, 3, 5) * 1.6 * Math.min(1, w / 8), w < 1.5 ? 4 : -99); }
  sdSand(x, z) { let d = 99; this.hole.bunkers.forEach((b, i) => { d = Math.min(d, blob(x, z, b, 0.16, i * 1.7)); }); return d; }
  sdWater(x, z) { let d = 99, lv = 0; this.hole.water.forEach((b, i) => { const q = blob(x, z, b, 0.13, i + 0.8); if (q < d) { d = q; lv = b[5]; } }); const e = this.sdSea(x, z); if (e < d) { d = e; lv = this.hole.sea.lv; } return [d, lv]; }
  sdSea(x, z) { const s = this.hole.sea; return s ? s.edge + noise(x / 38, 7, 21) * 7 + noise(x / 11, 3, 22) * 2 - (z - this.cz(clamp(x, this.x0, this.x1))) * s.side : 99; } // 海。波うちぎわは中心線にそって、ゆるく出入りする
  make(x, z) {
    const o = this.hole, G = o.green, T = o.tee, s = o.seed, d = z - this.cz(x), a = Math.abs(d); let h = this.ch(x);
    const side = smooth(24, 92, a) * (o.sea && d * o.sea.side > 0 ? 0.12 : 1); h += side * (17 + 9 * noise(x / 60, z / 60, s) + (d < 0 ? 7 : 0)) + noise(x / 34, z / 30, s + 1) * (0.7 + side * 3) + noise(x / 13, z / 12, s + 2) * (0.16 + side * 0.7);
    const [dw, lv] = this.sdWater(x, z); if (dw < 8) h = lerp(h, lv + 0.7 + Math.max(0, dw) * 0.16, 1 - smooth(0.5, 8, dw)); if (dw < 1.8) h = lerp(lv - 2.2, h, smooth(-6, 1.8, dw));
    const dg = this.sdGreen(x, z); if (dg < 13) { let g = G.h + (x - G.x) * G.slope[0] + (z - G.z) * G.slope[1]; for (const [bx, bz, bh, br] of G.bumps || []) g += bh * Math.exp(-((x - bx) ** 2 + (z - bz) ** 2) / (br * br)); h = lerp(g, h, smooth(0.8, 13, dg)); }
    const dt = this.sdTee(x, z); if (dt < 9) h = lerp(T.h, h, smooth(0.3, 9, dt));
    const ds = this.sdSand(x, z); if (ds < 1.6) h += 0.2 * smooth(1.6, 0.2, ds) * (ds > -0.4 ? 1 : 0.6) - 0.95 * smooth(0.1, -2.6, ds);
    return h;
  }
  // 格子の読み出し（絵の三角形と同じ分け方）
  cell(x, z) { const X = this.X, Z = this.Z, cx = clamp(x, X[0], X.at(-1) - 1e-6), cz = clamp(z, Z[0], Z.at(-1) - 1e-6); let i = this.ix[((cx - X[0]) * 4) | 0], j = this.iz[((cz - Z[0]) * 4) | 0]; while (X[i + 1] < cx) i++; while (Z[j + 1] < cz) j++; return [i, j, (cx - X[i]) / (X[i + 1] - X[i]), (cz - Z[j]) / (Z[j + 1] - Z[j])]; }
  height(x, z) { const [i, j, u, v] = this.cell(x, z), H = this.H, n = this.nz, a = H[i * n + j], b = H[(i + 1) * n + j], c = H[i * n + j + 1], d = H[(i + 1) * n + j + 1]; return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); }
  grad(x, z) { const [i, j, u, v] = this.cell(x, z), N = this.N, n = this.nz, f = (k) => lerp(lerp(N[(i * n + j) * 2 + k], N[((i + 1) * n + j) * 2 + k], u), lerp(N[(i * n + j + 1) * 2 + k], N[((i + 1) * n + j + 1) * 2 + k], u), v); return [f(0), f(1)]; }
  surface(x, z) {
    if (this.hole.sea && x > this.x0 + 4 && x < this.x1 - 22 && this.sdSea(x, z) < 2 && this.height(x, z) < this.hole.sea.lv) return S.WATER; if (Math.abs(z - this.cz(clamp(x, this.x0, this.x1))) > this.hole.ob || x < this.x0 + 4 || x > this.x1 - 22) return S.OB;
    const [dw, lv] = this.sdWater(x, z); if (dw < 4 && this.height(x, z) < lv) return S.WATER; if (this.sdGreen(x, z) < 0) return S.GREEN; if (this.sdSand(x, z) < 0) return S.SAND; if (this.sdTee(x, z) < 0) return S.TEE; const f = this.sdFair(x, z); return f < 0 ? S.FAIR : f < 3.2 || this.sdGreen(x, z) < 2.2 ? S.SEMI : S.ROUGH;
  }
  plant() { // 木を植える。コースの中・水・グリーンのまわりは避ける
    const R = rng(this.hole.seed * 7919 + 13), T = (this.trees = []), cells = (this.cells = new Map()); let tries = 0; const K = (THEMES[this.hole.theme] || THEMES.mountain).trees, n = Math.round(this.hole.trees * (K.n ?? 1));
    while (T.length < n && tries++ < n * 40) {
      const x = lerp(this.x0 + 4, this.x1 - 4, R()), z = lerp(this.z0 + 8, this.z1 - 8, R()), a = Math.abs(z - this.cz(x)), e = this.cw(x); if (a < e + 15 || (x < 80 && a < 17 + x * 0.12) || this.sdGreen(x, z) < 13 || this.sdSand(x, z) < 5 || this.sdWater(x, z)[0] < 5) continue; if (a < 42 && R() < 0.62) continue; if (x < -8 && a < 26) continue;
      const pine = noise(x / 45, z / 45, 9) + R() * 0.9 > K.mix, q = pine ? K.a : K.b, k = 0.75 + R() * 0.6, t = { x, z, y: this.height(x, z) - 0.15, pine, r: (pine ? 2.1 : 2.5) * k * q.r, h: (pine ? 9.5 : 6.6) * k * q.h, k, rot: R() * 6.28, tint: R() }; if (T.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + t.r) ** 2 * 0.55)) continue; T.push(t);
      for (let i = Math.floor((x - t.r) / 10); i <= Math.floor((x + t.r) / 10); i++) for (let j = Math.floor((z - t.r) / 10); j <= Math.floor((z + t.r) / 10); j++) { const c = i + ',' + j; (cells.get(c) || cells.set(c, []).get(c)).push(t); }
    }
  }
}
