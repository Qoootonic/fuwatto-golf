// ホールのデータから地形を作る。絵と物理の両方が、同じ格子を読む（ボールが浮いたり埋まったりしない）
import { clamp, lerp, smooth } from '../core/math.js';
import { THEMES } from './data/themes.js';
import { SHAPE, formOf } from './data/greens.js';
import { Path, Band, lineToPath } from './path.js';
export const S = { FAIR: 'fairway', SEMI: 'semi', ROUGH: 'rough', SAND: 'bunker', GREEN: 'green', TEE: 'tee', WATER: 'water', OB: 'ob' };
export const LABEL = { fairway: 'フェアウェイ', semi: 'セミラフ', rough: 'ラフ', bunker: 'バンカー', green: 'グリーン', tee: 'ティー', water: '池', ob: 'OB' };
const hash = (x, y, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), a), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b) * 2 - 1; }
export const rng = (s) => () => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
const blob = (x, z, [cx, cz, rx, rz, a = 0], wob = 0.12, s = 1) => { const c = Math.cos(a), n = Math.sin(a), dx = x - cx, dz = z - cz, u = (dx * c + dz * n) / rx, v = (-dx * n + dz * c) / rz, k = Math.hypot(u, v), t = Math.atan2(v, u); return (k - 1 - wob * (Math.sin(t * 2 + s) * 0.6 + Math.sin(t * 3 + s * 2.3) * 0.5)) * Math.min(rx, rz); };

export class Terrain {
  constructor(hole) {
    this.init(hole); const nx = this.X.length, nz = this.Z.length; this.nx = nx; this.nz = nz; this.H = new Float32Array(nx * nz); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) this.H[i * nz + j] = this.make(this.X[i], this.Z[j]);
    this.N = new Float32Array(nx * nz * 2); const e = 0.4, H = this.H, X = this.X, Z = this.Z; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = X[i], z = Z[j], k = (i * nz + j) * 2; if (this.path && Math.abs(this.path.near(x, z).D) > hole.ob + 14) { const a = Math.max(0, i - 1), b = Math.min(nx - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(nz - 1, j + 1); this.N[k] = (H[b * nz + j] - H[a * nz + j]) / (X[b] - X[a]); this.N[k + 1] = (H[i * nz + d] - H[i * nz + c]) / (Z[d] - Z[c]); continue; } /* 遠くは、となりの点から */ this.N[k] = (this.make(x + e, z) - this.make(x - e, z)) / (2 * e); this.N[k + 1] = (this.make(x, z + e) - this.make(x, z - e)) / (2 * e); }
    // 逆引き表
    this.ix = this.lut(this.X); this.iz = this.lut(this.Z); if (hole.green?.form) this.setPins(); this.plant();
  }
  init(hole) { // 広さと格子の線
    this.hole = hole; const T = hole.tee, G = hole.green, P = (this.path = new Path(hole.path || lineToPath(hole.line))), [a, b, c, d] = P.box(); T.a ??= 0; this.x0 = a - 10 - (hole.path ? 40 : 0); this.x1 = b + (hole.path ? 20 : 0); this.z0 = c - 110; this.z1 = d + 110;
    P.table(this.x0 - 4, this.x1 + 4, this.z0 - 4, this.z1 + 4); this.SG = P.near(G.x, G.z).S; this.cw = (s) => P.w(clamp(s, P.s0, P.s1)); this.wd = this.cw; this.creeks = (hole.creeks || []).map((q) => new Band(q.p, q.w)); this.wet = !!(hole.water.length || this.creeks.length || hole.sea); if (hole.path) hole.bunkers = hole.bunkers.filter((b) => this.sdWater(b[0], b[1])[0] > Math.min(b[2], b[3]) * 0.5 && Math.abs(P.near(b[0], b[1]).D) < hole.ob - 1); // 池や外にかかるバンカーは置かない
    // 道の高さを、面にひろげる。曲がり角の内側で、手前と先の高さが急に入れかわらないよう、近い所ほど重くまぜる
    { const Q = 8, nx = (this.bnx = Math.ceil((this.x1 - this.x0) / Q) + 4), nz = (this.bnz = Math.ceil((this.z1 - this.z0) / Q) + 4), B = (this.base = new Float32Array(nx * nz)), H = [...P.s].map((q) => P.h(q)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = this.x0 + (i - 1) * Q, z = this.z0 + (j - 1) * Q, D = []; let m = 1e9; for (let k = 0; k < P.n; k++) { const e = Math.hypot(P.x[k] - x, P.z[k] - z); D.push(e); if (e < m) m = e; } let u = 0, v = 0; for (let k = 0; k < P.n; k++) { const w = Math.exp(-(D[k] - m) / (3 + m * 0.16)); u += w; v += w * H[k]; } B[i * nz + j] = v / u; } }
    // 池の水面は、まわりのいちばん低い岸より下に。うねりで低くなったフェアウェイに、水がかぶらないように
    if (hole.path) for (const w of hole.water) { const c = Math.cos(w[4] || 0), n = Math.sin(w[4] || 0); let m = 1e9; for (let i = 0; i < 24; i++) { const t = i * 0.2618, u = Math.cos(t) * (w[2] * 1.12 + 7), v = Math.sin(t) * (w[3] * 1.12 + 7), x = w[0] + u * c - v * n, z = w[1] + u * n + v * c; if (Math.abs(P.near(x, z).D) < this.cw(P.S) + 8 && P.S > -8) m = Math.min(m, this.ground(x, z)); } w[5] = Math.min(w[5], m - 1.5); }
    // グリーンとティーのまわりは細かい格子
    const axis = (a, b, f) => { const o = [a]; while (o.at(-1) < b) o.push(o.at(-1) + f(o.at(-1))); return new Float64Array(o); }, near = (v, c, r) => Math.max(0, Math.abs(v - c) - r), M = hole.path ? 2.7 : 3;
    this.X = axis(this.x0, this.x1, (x) => Math.min(M, 0.5 + near(x, G.x, G.rx + 3) * 0.12, 0.9 + near(x, T.x, 9) * 0.12)); this.Z = axis(this.z0, this.z1, (z) => { const e = Math.max(c - 34 - z, z - d - 34, 0); return Math.min(4, 0.5 + near(z, G.z, G.rz + 3) * 0.1, (hole.path ? 2.3 : 1.2) + e * 0.08, hole.path ? 1 + near(z, T.z, 9) * 0.1 : 9); });
  }
  ground(x, z) { const Q = 8, u = clamp((x - this.x0) / Q + 1, 0.5, this.bnx - 1.51), v = clamp((z - this.z0) / Q + 1, 0.5, this.bnz - 1.51), i = Math.floor(u + 0.5), j = Math.floor(v + 0.5), a = u - i + 0.5, b = v - j + 0.5, B = this.base, n = this.bnz, w = (t) => [0.5 * (1 - t) ** 2, 0.75 - (t - 0.5) ** 2, 0.5 * t * t], wa = w(a), wb = w(b); let h = 0; for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) h += wa[p] * wb[q] * B[(i + p - 1) * n + j + q - 1]; return h; }
  // 道のり s・左右のずれ d の場所
  on(s, d = 0) { return this.path.at(s, d); }
  // カップまでの道のり（m）
  left(x, z) { return this.SG - this.path.near(x, z).S; }
  setPins() { // カップの場所: 平らで、ふちから離れた所を、なるべくはなして 4 つ
    const G = this.hole.green, L = [], ok = (x, z) => { if (this.sdGreen(x, z) > -3.6 || (this.hole.deep && this.sdWater(x, z)[0] < 15)) return false; for (const [a, b] of [[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]]) if (Math.hypot(...this.grad(x + a, z + b)) > 0.043) return false; return true; }, P = [], far = (p) => Math.min(...P.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))); for (let x = -G.rx; x <= G.rx; x += 1) for (let z = -G.rz; z <= G.rz; z += 1) if (ok(G.x + x, G.z + z)) L.push([Math.round((G.x + x) * 10) / 10, Math.round((G.z + z) * 10) / 10]);
    if (!L.length) return; const c = [G.x - G.rx * 0.25, G.z - G.rz * 0.2 * G.flip]; P.push(L.reduce((a, b) => (Math.hypot(b[0] - c[0], b[1] - c[1]) < Math.hypot(a[0] - c[0], a[1] - c[1]) ? b : a))); while (P.length < 4) { const q = L.reduce((a, b) => (far(b) > far(a) ? b : a)); if (far(q) < 3) break; P.push(q); } this.hole.pins = P;
  }
  lut(A) { const n = Math.ceil((A.at(-1) - A[0]) * 4) + 2, t = new Uint16Array(n); let k = 0; for (let i = 0; i < n; i++) { const v = A[0] + i / 4; while (k < A.length - 2 && A[k + 1] <= v) k++; t[i] = k; } return t; }
  // ── 境目までの距離（内側が負） ──
  sdGreen(x, z) { const G = this.hole.green, Q = SHAPE[G.shape]; if (!Q) return blob(x, z, [G.x, G.z, G.rx, G.rz, 0], 0.09, 2); const u = (x - G.x) / G.rx, v = (z - G.z) / G.rz, e = Math.exp(-3.5 * Math.min(4, v * v)), k = 1 - (Q.pinch || 0) * e; let X = x, Z = z; if (Q.bend) X += Q.bend * G.rx * G.flip * (0.35 - Math.min(1.5, v * v)); if (Q.pinch) X = G.x + (x - G.x) / k; void u; return blob(X, Z, [G.x, G.z, G.rx, G.rz, 0], Q.wob || 0.09, 2 + (this.hole.seed % 5)); }
  sdTee(x, z) { const T = this.hole.tee, c = Math.cos(T.a || 0), n = Math.sin(T.a || 0), u = x - T.x, v = z - T.z, dx = Math.abs(u * c + v * n) - T.rx + 1.5, dz = Math.abs(-u * n + v * c) - T.rz + 1.5; return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - 1.5; }
  sdFair(x, z) { const { S: s, D: d } = this.path.near(x, z), w = this.cw(s); let f = Math.max(Math.abs(d) - w - noise(s / 17, 3, 5) * 1.6 * Math.min(1, w / 8), w < 1.5 ? 4 : -99); const L = this.hole.fair; if (L) for (let i = 0; i < L.length; i++) f = Math.min(f, blob(x, z, L[i], 0.14, i * 2.1)); return f < 3 && this.hole.deep ? Math.max(f, 7.5 - this.sdWater(x, z)[0]) : f; } // 谷のがけには、フェアウェイを作らない
  sdBunk(x, z) { let d = 99; const L = this.hole.bunkers; for (let i = 0; i < L.length; i++) { const b = L[i], r = Math.max(b[2], b[3]) * 1.4 + 9; if (Math.abs(x - b[0]) > r || Math.abs(z - b[1]) > r) continue; d = Math.min(d, blob(x, z, b, 0.16, i * 1.7)); } return d; }
  sdSand(x, z) { const d = this.sdBunk(x, z), s = this.hole.sea; return s?.beach ? Math.min(d, this.sdSea(x, z, true) - s.beach * (1 + 0.3 * noise(x / 25, z / 25, 31))) : d; } // 浜辺も砂
  sdWater(x, z) { let d = 99, lv = 0; const L = this.hole.water; for (let i = 0; i < L.length; i++) { const b = L[i], q = blob(x, z, b, 0.13, i + 0.8); if (q < d) { d = q; lv = b[5]; } } for (const c of this.creeks) { const q = c.sd(x, z); if (q < d) { d = q; lv = c.lv; } } const e = this.sdSea(x, z); if (e < d) { d = e; lv = this.hole.sea.lv; } return [d, lv]; }
  sdSea(x, z, open = false) { const s = this.hole.sea; if (!s) return 99; let d = s.edge + noise(x / 38, z / 38, 21) * 7 + noise(x / 11, z / 11, 22) * 2 - this.path.near(x, z).D * s.side; if (s.bays && !open) for (let i = 0; i < s.bays.length; i++) d = Math.min(d, blob(x, z, s.bays[i], 0.13, i + 3)); return d; } // 海。波うちぎわは道にそって、ゆるく出入りする。bays は、入り江
  make(x, z) {
    const o = this.hole, G = o.green, T = o.tee, s = o.seed, { S: sp, D: d } = this.path.near(x, z), a = Math.abs(d), sea = o.sea && d * o.sea.side > 0; let h = this.ground(x, z);
    const K = (this.bk ??= (THEMES[o.theme] || THEMES.mountain).side ?? 1), side = smooth(24, 92, a) * (sea ? 0.12 : Math.max(0.25, Math.abs(K))); h += (K < 0 ? -46 * smooth(58 + noise(x / 26, z / 26, s) * 7, 84, a) + side * 5 : smooth(24, 92, a) * (sea ? 0.12 : K) * (17 + 9 * noise(x / 60, z / 60, s) + (d < 0 ? 7 : 0))) + noise(x / 34, z / 30, s + 1) * ((o.hilly ? 0.7 + 0.5 * o.hilly : 0.7) + side * 3) + noise(x / 13, z / 12, s + 2) * (0.16 + side * 0.7);
    if (o.hilly) h += o.hilly * (clamp(d, -26, 26) * 0.075 * noise(sp / 62, 4.5, s + 7) + noise(x / 58, z / 52, s + 8) * 5.5 * smooth(9, 48, a) * (sea ? 0.2 : 1)); // フェアウェイの左右の傾きと、わきの丘
    if (o.hills) for (const [hx, hz, hh, rx, rz, ha] of o.hills) { const c = Math.cos(ha), n = Math.sin(ha), u = ((x - hx) * c + (z - hz) * n) / rx, v = ((z - hz) * c - (x - hx) * n) / rz, q = u * u + v * v; if (q < 6) h += hh * Math.exp(-q * 1.1) * (1 + 0.16 * noise(x / 12, z / 12, s + 5)) * smooth(this.cw(sp) + 4, this.cw(sp) + 26, a); } // 曲がり角の内側の山など。フェアウェイにはかからない
    const [dw, lv] = this.sdWater(x, z), bw = o.sea?.beach || 0; if (bw && dw < bw + 16 && lv === o.sea.lv && this.sdSea(x, z, true) < dw + 0.5) h = lerp(lv + 0.5 + Math.max(0, dw) * 0.11, h, smooth(bw * 0.55, bw + 16, dw)); else if (dw < 8) h = lerp(h, lv + 0.7 + Math.max(0, dw) * 0.16, 1 - smooth(0.5, 8, dw)); if (dw < 1.8) h = lerp(lv - 2.2, h, smooth(-6, 1.8, dw));
    const dg = this.sdGreen(x, z); const bk = G.bank || 13; if (dg < bk) { let g = G.h + (x - G.x) * G.slope[0] + (z - G.z) * G.slope[1]; for (const [bx, bz, bh, br] of G.bumps || []) g += bh * Math.exp(-((x - bx) ** 2 + (z - bz) ** 2) / (br * br)); if (G.form) g += formOf(G, x, z); h = lerp(g, h, smooth(0.8, bk, dg)); }
    const dt = this.sdTee(x, z); if (dt < 9) h = lerp(T.h, h, smooth(0.3, 9, dt));
    const ds = this.sdBunk(x, z); if (ds < 1.6) h += 0.2 * smooth(1.6, 0.2, ds) * (ds > -0.4 ? 1 : 0.6) - 0.95 * smooth(0.1, -2.6, ds);
    return h;
  }
  // 格子の読み出し（絵の三角形と同じ分け方）
  cell(x, z) { const X = this.X, Z = this.Z, cx = clamp(x, X[0], X.at(-1) - 1e-6), cz = clamp(z, Z[0], Z.at(-1) - 1e-6); let i = this.ix[((cx - X[0]) * 4) | 0], j = this.iz[((cz - Z[0]) * 4) | 0]; while (X[i + 1] < cx) i++; while (Z[j + 1] < cz) j++; return [i, j, (cx - X[i]) / (X[i + 1] - X[i]), (cz - Z[j]) / (Z[j + 1] - Z[j])]; }
  height(x, z) { const [i, j, u, v] = this.cell(x, z), H = this.H, n = this.nz, a = H[i * n + j], b = H[(i + 1) * n + j], c = H[i * n + j + 1], d = H[(i + 1) * n + j + 1]; return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); }
  grad(x, z) { const [i, j, u, v] = this.cell(x, z), N = this.N, n = this.nz, f = (k) => lerp(lerp(N[(i * n + j) * 2 + k], N[((i + 1) * n + j) * 2 + k], u), lerp(N[(i * n + j + 1) * 2 + k], N[((i + 1) * n + j + 1) * 2 + k], u), v); return [f(0), f(1)]; }
  surface(x, z) {
    const o = this.hole, P = this.path, { S: s, D: d } = P.near(x, z), in0 = s > P.s0 + 2 && s < P.s1 - 22 && x > this.x0 + 2 && x < this.x1 - 2 && z > this.z0 + 2 && z < this.z1 - 2;
    if (o.sea && in0 && this.sdSea(x, z) < 2 && this.height(x, z) < o.sea.lv) return S.WATER; if (!in0) return S.OB;
    const [dw, lv] = this.sdWater(x, z); if (dw < 4 && this.height(x, z) < lv) return S.WATER; if (Math.abs(d) > o.ob) return S.OB; // コースの外でも、池は池
    if (this.sdGreen(x, z) < 0) return S.GREEN; if (this.sdSand(x, z) < 0) return S.SAND; if (this.sdTee(x, z) < 0) return S.TEE; const f = this.sdFair(x, z); return f < 0 ? S.FAIR : f < 3.2 || this.sdGreen(x, z) < 2.2 ? S.SEMI : S.ROUGH;
  }
  plant() { // 木を植える。コースの中・水・グリーンのまわりは避ける。keys: ここに 1 本 / woods: ここを林にする
    const o = this.hole, R = rng(o.seed * 7919 + 13), T = (this.trees = []), cells = (this.cells = new Map()), K = (THEMES[o.theme] || THEMES.mountain).trees, K0 = this.bk, P = this.path, G = o.green; let tries = 0;
    const add = (x, z, k, hk = 1, sp = 0.55, pn = null) => { const pine = pn ?? noise(x / 45, z / 45, 9) + R() * 0.9 > K.mix, q = pine ? K.a : K.b, t = { x, z, y: this.height(x, z) - 0.15, pine, r: (pine ? 2.1 : 2.5) * k * q.r, h: (pine ? 9.5 : 6.6) * k * q.h * hk, k, rot: R() * 6.28, tint: R() }; const r = Math.ceil((t.r + 9) / 10), ci = Math.floor(x / 10), cj = Math.floor(z / 10); for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (const e of cells.get(i + ',' + j) || []) if ((e.x - x) ** 2 + (e.z - z) ** 2 < (e.r + t.r) ** 2 * sp) return false; T.push(t);
      for (let i = Math.floor((x - t.r) / 10); i <= Math.floor((x + t.r) / 10); i++) for (let j = Math.floor((z - t.r) / 10); j <= Math.floor((z + t.r) / 10); j++) { const c = i + ',' + j; (cells.get(c) || cells.set(c, []).get(c)).push(t); } return true; };
    const ban = (x, z) => this.sdGreen(x, z) < 9 || this.sdSand(x, z) < 3 || this.sdWater(x, z)[0] < 4 || this.sdTee(x, z) < 12;
    for (const [x, z, k = 1.25, pn] of o.keys || []) if (this.sdWater(x, z)[0] > 2) add(x, z, k, 1, 0.1, pn == null ? null : !!pn);
    for (const [cx, cz, rx, rz, a, den = 1, hk = 1] of o.woods || []) { const n = Math.round((Math.PI * rx * rz * den) / 42), c = Math.cos(a), s = Math.sin(a); let m = 0; for (let i = 0; i < n * 8 && m < n; i++) { const r = Math.sqrt(R()), t = R() * 6.283, u = Math.cos(t) * r * rx, v = Math.sin(t) * r * rz, x = cx + u * c - v * s, z = cz + u * s + v * c; if (ban(x, z) || this.sdFair(x, z) < 5) continue; if (add(x, z, 0.8 + R() * 0.5, hk, 0.42)) m++; } }
    const n = T.length + Math.round(o.trees * (K.n ?? 1)), hug = o.hug ?? 15; while (T.length < n && tries++ < n * 40) { // 残りは、道の両がわへ
      const x = lerp(this.x0 + 4, this.x1 - 4, R()), z = lerp(this.z0 + 8, this.z1 - 8, R()), { S: s, D: d } = P.near(x, z), a = Math.abs(d), e = this.cw(s), k = 0.75 + R() * 0.6; if (a < e + hug || (s < 80 && a < 17 + s * 0.12) || a > 118 || this.sdGreen(x, z) < 13 || this.sdSand(x, z) < 5 || this.sdWater(x, z)[0] < 5) continue; if (a < 42 && R() < (o.thin ?? 0.62)) continue; if (o.path && a > 72 && R() < 0.45) continue; if ((K0 < 0 && a > 56) || a > (K.clear ?? 999)) continue; if (s < -8 && a < 26) continue; if (this.sdFair(x, z) < 6 || (s > this.SG && a < 14 && Math.abs(z - G.z) < 14 && x < G.x + G.rx + 16)) continue; add(x, z, k); }
  }
}
