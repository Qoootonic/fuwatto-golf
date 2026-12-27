// SDF → メッシュ（疎な surface nets → 表面へ投影 → 単純化 → SDF の勾配で法線）
import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready;
const B = 8;

export function gradient(f, x, y, z, e) {
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  const nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d, l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l, l / (4 * e)];
}

// opt: min,max(範囲) res(格子) error(単純化誤差 m) keep(x,y,z)→bool attrs(x,y,z)→[..](単純化で保つ値)
export function meshSDF(f, { min, max, res = 0.003, error = 0.0004, keep, clip, zone, attrs, attrWeight = 0.5, ne }) {
  const bs = B * res, nb = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / bs));
  const N = nb.map((b) => b * B + 2), blocks = new Map(), half = (bs * Math.sqrt(3)) / 2;
  for (let k = 0; k < nb[2]; k++) for (let j = 0; j < nb[1]; j++) for (let i = 0; i < nb[0]; i++) {
    const x0 = min[0] + i * bs, y0 = min[1] + j * bs, z0 = min[2] + k * bs;
    if (Math.abs(f(x0 + bs / 2, y0 + bs / 2, z0 + bs / 2)) > half * 1.7) continue;
    const v = new Float32Array((B + 1) ** 3); let q = 0, neg = 0;
    for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) { const d = f(x0 + a * res, y0 + b * res, z0 + c * res); if (d < 0) neg++; v[q++] = d; }
    if (neg && neg < q) blocks.set(i + nb[0] * (j + nb[1] * k), [i, j, k, v]);
  }
  const pos = [], cell = new Map(), id = (a, b, c) => a + N[0] * (b + N[1] * c), S = B + 1;
  for (const [bi, bj, bk, v] of blocks.values()) for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) {
    let n = 0, sx = 0, sy = 0, sz = 0; const at = (i, j, k) => v[a + i + S * (b + j + S * (c + k))];
    const e = (i, j, k, I, J, K) => { const p = at(i, j, k), r = at(I, J, K); if (p < 0 === r < 0) return; const t = p / (p - r); sx += i + (I - i) * t; sy += j + (J - j) * t; sz += k + (K - k) * t; n++; };
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { e(0, i, j, 1, i, j); e(i, 0, j, i, 1, j); e(i, j, 0, i, j, 1); }
    if (!n) continue;
    const A = bi * B + a, Bb = bj * B + b, C = bk * B + c;
    cell.set(id(A, Bb, C), pos.length / 3);
    pos.push(min[0] + (A + sx / n) * res, min[1] + (Bb + sy / n) * res, min[2] + (C + sz / n) * res);
  }
  let idx = [];
  const quad = (a, b, c, d, flip) => { if (a === undefined || b === undefined || c === undefined || d === undefined) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (const [bi, bj, bk, v] of blocks.values()) for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) {
    const g = (i, j, k) => v[a + i + S * (b + j + S * (c + k))], A = bi * B + a, Bb = bj * B + b, C = bk * B + c, o = g(0, 0, 0) < 0, G = (i, j, k) => cell.get(id(A - i, Bb - j, C - k));
    if (o !== g(1, 0, 0) < 0) quad(G(0, 1, 1), G(0, 0, 1), G(0, 0, 0), G(0, 1, 0), !o);
    if (o !== g(0, 1, 0) < 0) quad(G(1, 0, 1), G(1, 0, 0), G(0, 0, 0), G(0, 0, 1), !o);
    if (o !== g(0, 0, 1) < 0) quad(G(1, 1, 0), G(0, 1, 0), G(0, 0, 0), G(1, 0, 0), !o);
  }
  const E = ne ?? res * 0.6;
  for (let r = 0; r < 2; r++) for (let i = 0; i < pos.length; i += 3) {
    const d = f(pos[i], pos[i + 1], pos[i + 2]), g = gradient(f, pos[i], pos[i + 1], pos[i + 2], res * 0.5);
    const s = Math.max(-res * 0.6, Math.min(res * 0.6, d / Math.max(g[3], 0.5)));
    pos[i] -= g[0] * s; pos[i + 1] -= g[1] * s; pos[i + 2] -= g[2] * s;
  }
  if (keep) { const o = []; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]; if (keep((pos[a] + pos[b] + pos[c]) / 3, (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3, (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3)) o.push(idx[i], idx[i + 1], idx[i + 2]); } idx = o; }
  if (clip) idx = clipMesh(clip, pos, idx);
  const m = finish(f, pos, idx, { error, attrs, attrWeight, E }); return zone ? cutLines(f, zone, m, E) : m;
}

function finish(f, pos, idx, { error, attrs, attrWeight, E }) {
  const P = new Float32Array(pos), nv = P.length / 3, k = 3 + (attrs ? attrs(0, 0, 0).length : 0), A = new Float32Array(nv * k);
  for (let i = 0; i < nv; i++) { const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], g = gradient(f, ...p, E); A[i * k] = g[0]; A[i * k + 1] = g[1]; A[i * k + 2] = g[2]; if (attrs) attrs(...p).forEach((v, j) => { A[i * k + 3 + j] = v; }); }
  let I = new Uint32Array(idx);
  const w = [0.35, 0.35, 0.35]; while (w.length < k) w.push(attrWeight);
  const scale = MeshoptSimplifier.getScale(P, 3);
  if (error > 0) I = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, A, k, w, null, 0, error / scale)[0];
  const map = new Map(), position = [], normal = [], index = [];
  for (const v of I) { let n = map.get(v); if (n === undefined) { n = map.size; map.set(v, n); position.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); normal.push(A[v * k], A[v * k + 1], A[v * k + 2]); } index.push(n); }
  return { position, normal, index };
}

// 線の上の、値が 0 になる点（0〜1）
function root(g, P, a, b, va) { let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const t = (lo + hi) / 2, v = g(...[0, 1, 2].map((e) => P[a * 3 + e] + (P[b * 3 + e] - P[a * 3 + e]) * t)); (v > 0) === (va > 0) ? (lo = t) : (hi = t); } return (lo + hi) / 2; }
// g > 0 の側だけを残し、境目はその線どおりに切る（三角形ごと捨てると、切り口がギザギザになる）
function clipMesh(g, pos, idx) {
  const val = new Map(), at = (i) => { let v = val.get(i); if (v === undefined) val.set(i, (v = g(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]))); return v; }, mid = new Map(), out = [];
  const cut = (a, b) => { const k = a < b ? a * 4194304 + b : b * 4194304 + a; let v = mid.get(k); if (v === undefined) { const t = root(g, pos, a, b, at(a)); v = pos.length / 3; pos.push(...[0, 1, 2].map((e) => pos[a * 3 + e] + (pos[b * 3 + e] - pos[a * 3 + e]) * t)); mid.set(k, v); } return v; };
  for (let i = 0; i < idx.length; i += 3) {
    const T = [idx[i], idx[i + 1], idx[i + 2]], on = T.map((v) => at(v) > 0), n = on[0] + on[1] + on[2]; if (n === 3) { out.push(...T); continue; } if (!n) continue;
    const o = n === 1 ? on.indexOf(true) : on.indexOf(false), a = T[o], b = T[(o + 1) % 3], c = T[(o + 2) % 3], x = cut(a, b), y = cut(a, c); if (n === 1) out.push(a, x, y); else out.push(x, b, c, x, c, y);
  }
  return out;
}
// 差し色の境目に頂点を並べる。1) 境目が三角形より細かい所を分ける 2) 値が 0 の線で三角形を切り、その頂点の値を 0 にする
function cutLines(f, zone, m, E) {
  const P = m.position, N = m.normal, Z = [], nz = 2; let I = m.index; const zat = (x, y, z) => zone(x, y, z), key = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a);
  const put = (x, y, z) => { const g = gradient(f, x, y, z, E); P.push(x, y, z); N.push(g[0], g[1], g[2]); Z.push([...zat(x, y, z)]); return P.length / 3 - 1; };
  for (let i = 0; i < P.length / 3; i++) Z.push([...zat(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])]);
  const pt = (a, b, t) => [0, 1, 2].map((e) => P[a * 3 + e] + (P[b * 3 + e] - P[a * 3 + e]) * t);
  for (let pass = 0; pass < 4; pass++) {
    const mid = new Map(); let any = 0;
    const test = (a, b) => { const k = key(a, b); let v = mid.get(k); if (v !== undefined) return v; v = -1; const L = Math.hypot(...[0, 1, 2].map((e) => P[a * 3 + e] - P[b * 3 + e]));
      if (L > 0.0011) { const n = Math.min(12, Math.ceil(L / 0.0009)); for (let i = 1; i < n && v < 0; i++) { const t = i / n, z = zat(...pt(a, b, t)); for (let c = 0; c < nz; c++) { const l = Z[a][c] + (Z[b][c] - Z[a][c]) * t, za = Z[a][c] > 0, zb = Z[b][c] > 0, q = z[c] > 0; if ((za === zb && q !== za) || (za !== zb && Math.abs(z[c]) < 0.004 && Math.abs(l) < 0.004 && Math.abs(z[c] - l) > 0.0006 && L > 0.002)) { v = 0; break; } } } if (!v) { v = put(...pt(a, b, 0.5)); any++; } }
      mid.set(k, v); return v; };
    const out = []; for (let i = 0; i < I.length; i += 3) { const T = [I[i], I[i + 1], I[i + 2]], M = [test(T[0], T[1]), test(T[1], T[2]), test(T[2], T[0])], n = (M[0] >= 0) + (M[1] >= 0) + (M[2] >= 0);
      if (!n) out.push(...T); else if (n === 3) out.push(T[0], M[0], M[2], M[0], T[1], M[1], M[2], M[1], T[2], M[0], M[1], M[2]);
      else if (n === 1) { const o = M.findIndex((v) => v >= 0), a = T[o], b = T[(o + 1) % 3], c = T[(o + 2) % 3]; out.push(a, M[o], c, M[o], b, c); }
      else { const o = M.findIndex((v) => v < 0), a = T[o], b = T[(o + 1) % 3], c = T[(o + 2) % 3], x = M[(o + 1) % 3], y = M[(o + 2) % 3]; out.push(c, y, x, a, b, x, a, x, y); } }
    I = out; if (!any) break;
  }
  for (let c = 0; c < nz; c++) {
    const g = (x, y, z) => zat(x, y, z)[c], mid = new Map(), out = [], sg = (v) => (Math.abs(Z[v][c]) < 0.00012 ? 0 : Z[v][c] > 0 ? 1 : -1);
    for (let v = 0; v < Z.length; v++) if (!sg(v)) Z[v][c] = 0;
    const cut = (a, b) => { const k = key(a, b); let v = mid.get(k); if (v === undefined) { v = put(...pt(a, b, root(g, P, a, b, Z[a][c]))); for (let e = 0; e < c; e++) if (Z[a][e] === 0 && Z[b][e] === 0) Z[v][e] = 0; Z[v][c] = 0; mid.set(k, v); } return v; };
    for (let i = 0; i < I.length; i += 3) { const T = [I[i], I[i + 1], I[i + 2]], S = T.map(sg), p = S.filter((v) => v > 0).length, q = S.filter((v) => v < 0).length; if (!p || !q) { out.push(...T); continue; }
      if (p + q === 2) { const o = S.indexOf(0), a = T[o], b = T[(o + 1) % 3], d = T[(o + 2) % 3], x = cut(b, d); out.push(a, b, x, a, x, d); }
      else { const o = p === 1 ? S.indexOf(1) : S.indexOf(-1), a = T[o], b = T[(o + 1) % 3], d = T[(o + 2) % 3], x = cut(a, b), y = cut(a, d); out.push(a, x, y, x, b, d, x, d, y); } }
    I = out;
  }
  // 使わなくなった頂点はない（分けるだけ）。長さ 0 の三角形は捨てる
  const O = []; for (let i = 0; i < I.length; i += 3) if (I[i] !== I[i + 1] && I[i + 1] !== I[i + 2] && I[i] !== I[i + 2]) O.push(I[i], I[i + 1], I[i + 2]);
  return { position: P, normal: N, index: O, zone: Z };
}
