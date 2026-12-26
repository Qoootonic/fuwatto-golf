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
export function meshSDF(f, { min, max, res = 0.003, error = 0.0004, keep, attrs, attrWeight = 0.5, ne }) {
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
  return finish(f, pos, idx, { error, attrs, attrWeight, E });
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
