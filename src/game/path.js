// ホールの道。中心線の点 [x, z, 高さ, フェアウェイの半分の幅] をつないだ折れ線で、どちらへ何度でも曲がれる
//  s: ティーからの道のり(m) / d: 道から左右へのずれ(m、右が +)
import { clamp, pchip } from '../core/math.js';
const CELL = 8;
export class Path {
  constructor(P) {
    const n = P.length; this.n = n; this.x = new Float64Array(n); this.z = new Float64Array(n); this.s = new Float64Array(n); let at = 0, bd = 1e9;
    P.forEach((p, i) => { this.x[i] = p[0]; this.z[i] = p[1]; if (i) this.s[i] = this.s[i - 1] + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); const d = Math.hypot(p[0], p[1]); if (d < bd) { bd = d; at = i; } });
    const s0 = this.s[at]; for (let i = 0; i < n; i++) this.s[i] -= s0; this.h = pchip([...this.s], P.map((p) => p[2])); this.w = pchip([...this.s], P.map((p) => p[3])); this.s0 = this.s[0]; this.s1 = this.s[n - 1]; this.qx = NaN; this.S = 0; this.D = 0; this.tab = null;
  }
  box() { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < this.n; i++) { a = Math.min(a, this.x[i]); b = Math.max(b, this.x[i]); c = Math.min(c, this.z[i]); d = Math.max(d, this.z[i]); } return [a, b, c, d]; }
  // 近い点の表。マスごとに、いちばん近くなりうる点だけを覚える
  table(x0, x1, z0, z1) { this.bx = x0; this.bz = z0; this.nx = Math.ceil((x1 - x0) / CELL) + 1; this.nz = Math.ceil((z1 - z0) / CELL) + 1; const T = new Array(this.nx * this.nz); for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.nz; j++) { const cx = x0 + (i + 0.5) * CELL, cz = z0 + (j + 0.5) * CELL; let m = 1e9; const D = []; for (let k = 0; k < this.n; k++) { const d = Math.hypot(this.x[k] - cx, this.z[k] - cz); D.push(d); if (d < m) m = d; } const L = []; for (let k = 0; k < this.n; k++) if (D[k] < m + CELL * 1.5 + 5) L.push(k); T[i * this.nz + j] = Uint16Array.from(L); } this.tab = T; }
  // いちばん近い道の上の点。結果は this.S（道のり）と this.D（左右のずれ）に入る。両はしの先は、まっすぐのばして考える
  near(x, z) {
    if (x === this.qx && z === this.qz) return this; this.qx = x; this.qz = z; let L = null; if (this.tab) { const i = Math.floor((x - this.bx) / CELL), j = Math.floor((z - this.bz) / CELL); if (i >= 0 && j >= 0 && i < this.nx && j < this.nz) L = this.tab[i * this.nz + j]; }
    const X = this.x, Z = this.z, n = this.n, m = L ? L.length : n; let best = 1e18; for (let q = 0; q < m; q++) { const k = L ? L[q] : q; if (k >= n - 1) continue; this.seg(k, x, z); if (this.sq < best) { best = this.sq; this.S = this.ss; this.D = this.sd; } if (L && q && L[q - 1] !== k - 1 && k > 0) { this.seg(k - 1, x, z); if (this.sq < best) { best = this.sq; this.S = this.ss; this.D = this.sd; } } else if (L && !q && k > 0) { this.seg(k - 1, x, z); if (this.sq < best) { best = this.sq; this.S = this.ss; this.D = this.sd; } } } void X; void Z; return this;
  }
  seg(k, x, z) { const ax = this.x[k], az = this.z[k], ux = this.x[k + 1] - ax, uz = this.z[k + 1] - az, l = Math.hypot(ux, uz) || 1e-9, tx = ux / l, tz = uz / l, dx = x - ax, dz = z - az; let t = dx * tx + dz * tz; if (t < 0 && k > 0) t = 0; else if (t > l && k < this.n - 2) t = l; const ex = dx - tx * t, ez = dz - tz * t; this.sq = ex * ex + ez * ez; this.ss = this.s[k] + t; const c = tx * dz - tz * dx; this.sd = Math.sqrt(this.sq) * (c < 0 ? -1 : 1); }
  idx(s) { let a = 0, b = this.n - 2; while (a < b) { const m = (a + b + 1) >> 1; if (this.s[m] <= s) a = m; else b = m - 1; } return a; }
  dir(s) { const f = (k) => { const i = clamp(k, 0, this.n - 2); return [this.x[i + 1] - this.x[i], this.z[i + 1] - this.z[i]]; }, i = this.idx(s), [a, b] = f(i), [c, d] = f(i - 1), [e, g] = f(i + 1); return Math.atan2(b + d + g, a + c + e); }
  at(s, d = 0) { const i = this.idx(s), l = this.s[i + 1] - this.s[i], t = (s - this.s[i]) / l, ux = (this.x[i + 1] - this.x[i]) / l, uz = (this.z[i + 1] - this.z[i]) / l; if (!d) return [this.x[i] + ux * t * l, this.z[i] + uz * t * l]; const a = this.dir(s); return [this.x[i] + ux * t * l - Math.sin(a) * d, this.z[i] + uz * t * l + Math.cos(a) * d]; }
}
// むかしの書き方（x ごとの z・高さ・幅）を、道の点に直す
export function lineToPath(L) { const X = L.map((p) => p[0]), f = [1, 2, 3].map((k) => pchip(X, L.map((p) => p[k]))), o = []; for (let x = X[0]; x < X.at(-1); x += 4) o.push([x, f[0](x), f[1](x), f[2](x)]); const e = X.at(-1); o.push([e, f[0](e), f[1](e), f[2](e)]); if (!o.some((p) => p[0] === 0)) o.push([0, f[0](0), f[1](0), f[2](0)]); return o.sort((a, b) => a[0] - b[0]).filter((p, i, A) => !i || p[0] - A[i - 1][0] > 0.01); }
// 小川など、幅のある帯。点 [x, z, 水面の高さ]
export class Band {
  constructor(P, w, wob = 0.25) { this.P = P; this.w = w; this.wob = wob; const e = w + 14; this.b = [Math.min(...P.map((p) => p[0])) - e, Math.max(...P.map((p) => p[0])) + e, Math.min(...P.map((p) => p[1])) - e, Math.max(...P.map((p) => p[1])) + e]; this.lv = 0; }
  sd(x, z) { const b = this.b; if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) return 99; const P = this.P; let m = 1e18, lv = 0, S = 0; for (let i = 0; i < P.length - 1; i++) { const [ax, az, al] = P[i], [bx, bz, bl] = P[i + 1], ux = bx - ax, uz = bz - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1e-9), 0, 1), q = (x - ax - ux * t) ** 2 + (z - az - uz * t) ** 2; if (q < m) { m = q; lv = al + (bl - al) * t; S = i + t; } } this.lv = lv; return Math.sqrt(m) - this.w * (1 + this.wob * (0.6 * Math.sin(S * 0.9) + 0.4 * Math.sin(S * 2.3 + 1))); }
}
