// 髪: 頭皮に沿う「毛束」を曲線で並べる。先細りの束＋下地キャップ。
import { sub, add, dot, cross, norm, scale, ss, clamp, mix, rng, len, spline } from './sdf.mjs';
import { normals } from './garments.mjs';

export function makeHair(b, G) {
  const { F, cy, hz, S } = b, headL = b.skullD, k = b.hk, C = [0, cy + 0.118 * k, hz - 0.008];
  const dir = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const surf = (az, el, off = 0.012) => { const d = dir(az, el); let lo = 0.02, hi = 0.4; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; headL(C[0] + d[0] * m, C[1] + d[1] * m, C[2] + d[2] * m) < off ? (lo = m) : (hi = m); } return add(C, d, lo); };
  const D = Math.PI / 180;
  const squash = (p) => { // 帽子の下に収める
    const over = p[1] - (G.hp(p[2]) - 0.002); if (over <= -0.07) return p;
    const lim = 0.0145 + Math.max(0, -over) * 0.42, d = headL(...p); if (d <= lim) return p;
    let q = p; const c = [0, Math.min(p[1], C[1] + 0.03), C[2]]; let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; q = add(c, sub(p, c), m); headL(...q) < lim ? (lo = m) : (hi = m); }
    const s = ss(-0.07, -0.045, over); return add(p, sub(add(c, sub(p, c), lo), p), s);
  };

  const pinch = (p) => { // サンバイザーの帯の下だけ、髪を押さえる（上と下はふくらんだまま）
    const over = p[1] - G.hp(p[2]); if (over < -0.045 || over > 0.075) return p;
    const lim = 0.0155 + 0.5 * Math.max(0, -over) + 0.45 * Math.max(0, over - 0.034), d = headL(...p), a = lim * 0.55, w = 1 - ss(0.038, 0.055, d); if (d <= a || w <= 0) return p;
    const to = a + (lim - a) * (1 - Math.exp(-(d - a) / (lim - a))), c = [0, Math.min(p[1], C[1] + 0.03), C[2]]; let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; headL(...add(c, sub(p, c), m)) < to ? (lo = m) : (hi = m); }
    return add(p, sub(add(c, sub(p, c), lo), p), w);
  };

  function style(name, build) {
    const V = [], N = [], uv = [], I = [], St = [], W = [], Z = [], Hp = [], Vp = [], springs = {};
    const R = rng([...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
    const chain = (id, pts) => pts.slice(0, -1).map((p, i) => { springs[id + (i + 1)] = { pos: p, parent: i ? id + i : 'head', tail: pts[i + 1] }; return id + (i + 1); });
    // 毛束。pts: 制御点, w: 幅, th: 厚み, o.bones: 揺れ骨
    function lock(pts, w, th, o = {}) {
      if (o.fine !== false && w > 0.0115) { // 細い毛束を両脇と上に添えて、毛先を割る
        const L = o.blunt ? 0 : 1, n = pts.length, sub1 = (sd, lift, k, cut) => { const q = pts.map((p, i) => { const t = i / (n - 1), a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], ax = o.axis ? o.axis(p, t) : [0, Math.min(p[1], C[1]), C[2]], up = norm(sub(p, ax)), s = norm(cross(norm(sub(b, a)), up)); return add(add(p, s, sd * w * (0.35 + 0.65 * ss(0, 0.7, t))), up, lift * th * ss(0, 0.3, t) * (L ? 1 - 0.35 * t : 1 - ss(0.75, 1, t))); }); if (L) q[n - 1] = add(q[n - 2], sub(q[n - 1], q[n - 2]), cut); lock(q, w * k, th * 0.62, { ...o, fine: false, ring: 6, seg: Math.max(9, Math.round((o.seg ?? 16) * 0.7)), root: L ? 0.5 : 0.04 }); };
        sub1(0.62, 0.3, 0.3, 0.86 + 0.24 * R()); sub1(-0.62, 0.3, 0.3, 0.86 + 0.24 * R()); sub1((R() - 0.5) * 0.7, 0.72, 0.26, 0.78 + 0.2 * R()); if (L) w *= 0.88;
      }
      const n = pts.length, ts = [0]; for (let i = 1; i < n; i++) ts.push(ts[i - 1] + Math.max(1e-4, Math.pow(len(...sub(pts[i], pts[i - 1])), 0.75)));
      const f = [0, 1, 2].map((q) => spline(ts, pts.map((p) => p[q]))), T = ts[n - 1], seg = Math.round((o.seg ?? 16) * (F ? 1.45 : 1.25)), ring = o.ring ?? 14;
      const base = V.length / 3, v0 = R() * 7, ridge = o.ridge ?? 0.16, ph = R() * 6;
      let ps = null; const tw = o.twist ?? 0;
      for (let i = 0; i <= seg; i++) {
        const t = i / seg, P = f.map((g) => g(t * T)), Q = f.map((g) => g(Math.min(1, t + 0.01) * T)), Q0 = f.map((g) => g(Math.max(0, t - 0.01) * T)), tg = norm(sub(Q, Q0));
        const ax = o.axis ? o.axis(P, t) : [0, Math.min(P[1], C[1]), C[2]];
        let out = norm(sub(P, ax)); let sd = norm(cross(tg, out)); if (ps && dot(sd, ps) < 0) sd = scale(sd, -1); if (ps) sd = norm(add(scale(sd, 0.6), ps, 0.4)); ps = sd;
        out = norm(cross(sd, tg)); if (dot(out, sub(P, ax)) < 0) out = scale(out, -1);
        if (tw) { const a = tw * t, s2 = add(scale(sd, Math.cos(a)), out, Math.sin(a)); out = add(scale(out, Math.cos(a)), sd, -Math.sin(a)); sd = s2; }
        const tip = o.blunt ? Math.pow(1 - Math.pow(t, 14), 0.5) * mix(1, 0.8, t) : Math.pow(1 - Math.pow(t, o.p ?? 2.4), 0.8);
        const rw = w * (o.prof ? o.prof(t) : tip * mix(o.root ?? 0.55, 1, ss(0, 0.32, t))), rt = th * (o.prof ? o.prof(t) : tip * mix(0.7, 1, ss(0, 0.3, t)));
        const e = Math.max(rw, 2e-4), et = Math.max(rt, 1.5e-4);
        for (let j = 0; j <= ring; j++) {
          const a = (j / ring) * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a), rd = 1 + (sa > 0 ? ridge * (Math.cos(ca * 5.5 + ph) * 0.75 + Math.cos(ca * 13 + ph * 2) * 0.45) * sa : 0);
          const p = add(add(P, sd, e * ca), out, (sa > 0 ? et * sa * rd : et * 0.45 * sa) - e * e * ca * ca * (o.curl ?? 5) * 0.5);
          V.push(...p); uv.push(v0 + ((1 - ca) / 2) * w * 40 + (sa < 0 ? 3 : 0), t); St.push(...tg);
          const m = {}; if (o.bones) { let left = 1; const bs = o.bones; for (let q = bs.length - 1; q >= 0; q--) { const s = springs[bs[q]], u = o.bt ? o.bt(t) : t, a0 = q / bs.length, g = q === 0 ? ss(0, 0.08, u - (o.b0 ?? 0)) : ss(a0 - 0.12, a0 + 0.12, u); const ww = left * g; if (ww > 0.001) m[bs[q]] = ww; left -= ww; } if (left > 0.001) m.head = left; } else m.head = 1;
          W.push(m); Z.push([0.05 * (o.blunt ? 0 : t * t), 0.05, clamp((o.ao ?? 1) * mix(o.ao0 ?? 0.75, 1, ss(0, 0.4, t)) * (sa < -0.1 ? 0.62 : 1), 0, 1)]);
          Hp.push(...(o.hat ? o.hat(p) : squash(p))); Vp.push(...pinch(p));
          if (i && j) { const x = base + (i - 1) * (ring + 1) + j - 1, y = base + i * (ring + 1) + j - 1; I.push(x, y, y + 1, x, y + 1, x + 1); }
        }
      }
      // 向きをそろえる（外向き法線）
      const st = I.length - seg * ring * 6, q = I.slice(st, st + 6 * Math.floor(ring / 4) + 3).slice(-3), P3 = q.map((i) => [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]]);
      const mid = Math.floor(seg / 2) * (ring + 1) + base, cc = [0, 0, 0]; for (let j = 0; j < ring; j++) for (let e = 0; e < 3; e++) cc[e] += V[(mid + j) * 3 + e] / ring;
      const a = mid + 1, vA = [0, 1, 2].map((e) => V[a * 3 + e]), vB = [0, 1, 2].map((e) => V[(a + 1) * 3 + e]), vC = [0, 1, 2].map((e) => V[(a + ring + 1) * 3 + e]);
      if (dot(cross(sub(vC, vA), sub(vB, vA)), sub(vA, cc)) < 0) for (let i = st; i < I.length; i += 3) { const z = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = z; }
    }
    // 下地。hair(az)→生え際の仰角
    function capMesh(line, off = 0.008, o = {}) {
      const nu = 56, nv = 14, base = V.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const az = (i / nu) * 2 * Math.PI - Math.PI, el = mix(Math.PI / 2, line(az), j / nv), p = surf(az, el, off * (j === nv ? 0.1 : 1)), d = dir(az, el);
        V.push(...p); uv.push(i * 0.35, 0.3 + (0.14 * j) / nv); const q = surf(az, el - 0.03, off); St.push(...norm(sub(q, p))); W.push({ head: 1 }); Z.push([0, 0.05, o.ao ?? 0.72]); Hp.push(...squash(p)); Vp.push(...pinch(p));
        if (i && j) { const x = base + (j - 1) * (nu + 1) + i - 1, y = base + j * (nu + 1) + i - 1; I.push(x, y, y + 1, x, y + 1, x + 1); }
      }
    }
    const extra = [];
    build({ lock, capMesh, chain, R, extra, squash });
    return { name, position: V, index: I, uv, strand: St, weights: W, zone: Z, hat: Hp, vis: Vp, springs, normal: normals(V, I, (p) => p.map((q) => Math.round(q * 1e5)).join()), extra };
  }

  const jit = (R, a) => (R() - 0.5) * 2 * a;
  // 頭皮上を (az,el) の列でたどる
  const path = (pts, off) => pts.map(([az, el, o]) => surf(az * D, el * D, o ?? off));
  const below = (p, dx, dy, dz) => [p[0] + dx, p[1] + dy, p[2] + dz];
  const faceLine = (front, sideB, back) => (az) => { const a = Math.abs(az) / D; return (a < 46 ? mix(front, front - 3, a / 46) + 1.6 * Math.cos(az * 9) * ss(46, 34, a) : a < 80 ? mix(front - 3, sideB, ss(46, 74, a)) : mix(sideB, back, ss(88, 140, a))) * D; };

  // 前髪: つむじ寄りから額へ。tips: [az, 先端のel, 幅, 分け目azずれ]
  function bangs(h, list, { off = 0.014, th = 0.0075, start = 68, lift = 0.007, p = 2.2 } = {}) {
    list.forEach(([az, tip, w, from = az * 0.55, bend = 0], i) => {
      const mid = mix(from, az, 0.55) + bend;
      h.lock(path([[from, start, off - 0.003], [mix(from, mid, 0.6), start - (start - tip) * 0.32, off + lift], [mid, start - (start - tip) * 0.62, off + lift * 1.2], [mix(mid, az, 0.75), tip + 8, off + lift * 0.75], [az, tip, off - 0.002 + (i % 3) * 0.0008]]), w, th, { p, root: 0.7, seg: 16, curl: 6 });
    });
  }
  // 頭頂から後ろを覆う束
  function crown(h, { n = 11, a0 = 70, a1 = 290, endEl = -28, w = 0.03, th = 0.009, off = 0.015, ends, ao = 1, blunt, start = 82, seg = 14 }) {
    for (let i = 0; i < n; i++) {
      const az = mix(a0, a1, (i + 0.5) / n) + jit(h.R, 2.5), e = endEl + jit(h.R, 3);
      const p = path([[az * 0.96 + 7, start, off - 0.002], [az, 52, off + 0.004], [az, 22, off + 0.006], [az, -4, off + 0.004], [az, e, off]]);
      h.lock(ends ? [...p.slice(0, 4), ...ends(az, i, p)] : p, w * (1 + jit(h.R, 0.12)), th, { ao, root: 0.75, blunt, seg });
    }
  }
  const out = [];
  if (F) {
    const sweep = [[-52, -4, 0.013, -8], [-41, 5, 0.0165, -4], [-27, 9, 0.0175, 0], [-13, 8, 0.0165, 4], [1, 7, 0.0165, 8], [14, 10, 0.0165, 13], [28, 14, 0.0175, 18], [42, 8, 0.0165, 24], [54, -4, 0.013, 28]];
    const sideLocks = (h, L, bones) => { for (const s of [1, -1]) {
      const a = surf(s * 63 * D, 36 * D, 0.012), m = surf(s * 74 * D, 4 * D, 0.012), e = surf(s * 74 * D, -22 * D, 0.0095);
      const bs = bones && h.chain(bones + (s > 0 ? 'L' : 'R'), [below(m, 0, -0.03, 0), below(m, s * 0.002, -0.03 - L * 0.4, 0.002), below(m, s * 0.001, -0.03 - L * 0.85, 0.004)]);
      h.lock([surf(s * 40 * D, 66 * D, 0.012), a, m, e, below(e, s * 0.004, -L * 0.35, 0.003), below(e, s * 0.003, -L * 0.72, 0.006), below(e, -s * 0.006, -L, 0.012)], 0.0145, 0.0065, { p: 3, bones: bs, bt: (t) => clamp((t - 0.42) / 0.58, 0, 1), root: 0.6, seg: 20 });
      h.lock([surf(s * 50 * D, 60 * D, 0.01), surf(s * 76 * D, 30 * D, 0.01), surf(s * 84 * D, 0, 0.0105), below(e, s * 0.004, 0.005, -0.012), below(e, s * 0.007, -L * 0.3, -0.012), below(e, s * 0.003, -L * 0.6, -0.008)], 0.0125, 0.006, { p: 3, bones: bs, bt: (t) => clamp((t - 0.45) / 0.8, 0, 1), root: 0.6, ao: 0.9 });
    } };
    // ロング
    out.push(style('hair_long', (h) => {
      h.capMesh(faceLine(40, -8, -34), 0.011, { ao: 1 });
      const yT = 1.07, zb = -0.118;
      const B = h.chain('hairBack', [[0, cy + 0.03, zb + 0.006], [0, cy - 0.055, zb - 0.004], [0, cy - 0.145, zb - 0.012], [0, cy - 0.24, zb - 0.016], [0, yT, zb - 0.012]]);
      const layer = (n, a0, a1, w, th, rIn, ao, yEnd, blunt) => { for (let i = 0; i < n; i++) { const q = (i + 0.5) / n, az = mix(a0, a1, q) + jit(h.R, 2), x = Math.sin(az * D), c = Math.cos(az * D); const p = path([[az * 0.96 + 7, 80, rIn - 0.003], [az, 50, rIn + 0.004], [az, 18, rIn + 0.006], [az, -8, rIn + 0.003]]); const e = p[3], X = x * 0.112, y2 = yEnd + jit(h.R, 0.022) + Math.abs(x) * 0.02; const Zq = (u) => mix(e[2], zb - 0.012 + (1 - Math.abs(c)) * 0.05, u); h.lock([...p, [mix(e[0], X, 0.5), cy - 0.03, Zq(0.5)], [X * 1.0, cy - 0.13, Zq(0.95) - rIn * 0.3], [X * 0.98, (cy - 0.13 + y2) / 2, Zq(1) - 0.004], [X * 0.8, y2, Zq(1) + 0.004]], w * (1 + jit(h.R, 0.1)), th, { bones: B, bt: (t) => clamp((t - 0.4) / 0.6, 0, 1), root: 0.7, seg: 26, ao, p: 4, blunt }); } };
      layer(9, 100, 260, 0.03, 0.009, 0.01, 0.72, yT + 0.01);
      layer(10, 88, 272, 0.0265, 0.0095, 0.016, 1, yT + 0.03);
      sideLocks(h, 0.15, 'hairSide');
    }));
    // ポニーテール
    out.push(style('hair_pony', (h) => {
      h.capMesh(faceLine(40, -8, -34), 0.011);
      const root = surf(180 * D, 34 * D, 0.012);
      // 結び目へ集まる束
      for (let i = 0; i < 17; i++) { const az = mix(62, 298, i / 16), low = Math.abs(az - 180) < 70, e0 = low ? -36 : mix(-14, 28, ss(80, 118, Math.abs(az - 180))); const a = surf(az * D, e0 * D, 0.004), tgt = add(root, [Math.sin(az * D) * 0.013, -Math.cos((az - 180) * D) * 0.013, 0.004]); const m1 = [0, 1, 2].map((q) => mix(a[q], tgt[q], 0.33)), m2 = [0, 1, 2].map((q) => mix(a[q], tgt[q], 0.7)); const pj = (p, o) => { const v = sub(p, C), l = len(...v), az2 = Math.atan2(v[0], v[2]), el2 = Math.asin(v[1] / l); return surf(az2, el2, o); }; h.lock([a, pj(m1, 0.0135), pj(m2, 0.014), tgt], 0.0225, 0.0075, { blunt: true, root: 0.06, seg: 16, ao: 0.95 }); }
      const T = [root, add(root, [0, 0.012, -0.045]), add(root, [0.004, -0.045, -0.088]), add(root, [0.008, -0.14, -0.1]), add(root, [0.01, -0.235, -0.085]), add(root, [0.006, -0.32, -0.06])];
      const B = h.chain('hairTail', [T[1], T[2], T[3], T[4], T[5]]);
      const drop = (p) => [p[0], p[1] - 0.052, p[2] - 0.004];
      const at = (t) => { const q = t * 5, i = Math.min(4, q | 0), f = q - i; return [0, 1, 2].map((e) => mix(T[i][e], T[i + 1][e], f)); };
      for (let i = 0; i < 13; i++) { const c = i === 12, a = (i / 12) * 2 * Math.PI, r = c ? 0 : 0.0235, L = 1 - 0.12 * h.R() - (i % 2) * 0.09; const off = (rr) => [Math.cos(a) * rr, Math.sin(a) * rr * 0.75, Math.sin(a) * rr * 0.55];
        h.lock([[0, 0.3], [0.14, 0.62], [0.32, 1.12], [0.55, 1.18], [0.78, 0.92], [1, 0.4]].map(([t, rr]) => add(at(t * L), off(r * rr))), 0.0205, 0.0105, { bones: B, bt: (t) => clamp((t * L - 0.12) / 0.88, 0, 1), axis: (P, t) => add(P, off(-0.03 - 1e-4)), root: 0.6, p: 3.4, seg: 24, ao0: 0.8, hat: drop, curl: 10 }); }
      sideLocks(h, 0.115, 'hairSide');
      h.extra.push({ kind: 'tie', pos: add(root, [0, 0.004, -0.012]), n: norm(sub(T[1], T[0])), r: 0.0155, drop });
    }));
    // ボブ
    out.push(style('hair_bob', (h) => {
      h.capMesh(faceLine(42, -8, -36));
      const mk = (n, a0, a1, off, w, ao, y1) => { for (let i = 0; i < n; i++) { const az = mix(a0, a1, (i + 0.5) / n) + jit(h.R, 1.5), s = Math.sin(az * D), c = Math.cos(az * D), p = path([[az * 0.96 + 7, 80, off - 0.002], [az, 50, off + 0.006], [az, 20, off + 0.01], [az, -2, off + 0.011]]); const y = cy + y1 + 0.016 * (1 - c) * 0.5 + jit(h.R, 0.004); const rx = 0.107 + off * 0.5, rz = 0.112 + off * 0.5; h.lock([...p, [s * rx, y + 0.036, hz - 0.012 + c * rz * 0.96], [s * rx * 0.985, y + 0.012, hz - 0.012 + c * rz * 0.94], [s * rx * 0.83, y - 0.008, hz - 0.012 + c * rz * 0.78]], w, 0.0105, { root: 0.7, seg: 20, ao, p: 6 }); } };
      mk(12, 74, 286, 0.011, 0.028, 0.72, -0.012); mk(13, 66, 294, 0.018, 0.0255, 1, 0.0);
    }));
    // ゆるふわウェーブ
    out.push(style('hair_wave', (h) => {
      h.capMesh(faceLine(40, -8, -34));
      const B = { C: h.chain('hairBack', [[0, cy + 0.02, -0.11], [0, cy - 0.06, -0.122], [0, cy - 0.15, -0.125]]), L: h.chain('hairWaveL', [[0.088, cy + 0.03, -0.03], [0.108, cy - 0.03, -0.038], [0.108, cy - 0.12, -0.04]]), R: h.chain('hairWaveR', [[-0.088, cy + 0.03, -0.03], [-0.108, cy - 0.03, -0.038], [-0.108, cy - 0.12, -0.04]]) };
      const mk = (n, a0, a1, off, w, ao, L) => { for (let i = 0; i < n; i++) { const az = mix(a0, a1, (i + 0.5) / n) + jit(h.R, 3), s = Math.sin(az * D), c = Math.cos(az * D), p = path([[az * 0.96 + 7, 80, off - 0.002], [az, 50, off + 0.006], [az, 20, off + 0.01], [az, -4, off + 0.01]]); const ph = i * 1.9, rx = 0.108 + off * 0.6, rz = 0.114 + off * 0.5, LL = L * (0.9 + 0.2 * h.R()); const wv = (k2, a) => { const q = Math.sin(ph + k2 * 2.5) * a; return [c * q, 0, -s * q]; }; const pt = (y, r, k2, a) => add([s * rx * r, cy + y, hz - 0.014 + c * rz * r], wv(k2, a)); const bn = Math.abs(az - 180) < 38 ? B.C : az < 180 ? B.L : B.R; h.lock([...p, pt(0.035, 1.02, 0, 0.007), pt(0.035 - LL * 0.3, 1.08, 1, 0.014), pt(0.035 - LL * 0.58, 1.02, 2, 0.016), pt(0.035 - LL * 0.82, 1.09, 3, 0.017), pt(0.035 - LL, 0.96, 4, 0.02)], w, 0.0125, { bones: bn, bt: (t) => clamp((t - 0.45) / 0.55, 0, 1), root: 0.65, seg: 30, ao, p: 5, ridge: 0.22 }); } };
      mk(10, 78, 282, 0.011, 0.028, 0.72, 0.17); mk(11, 68, 292, 0.019, 0.0255, 1, 0.185);
    }));
    // ツインテール・おさげ・お団子・ショート
    const gather = (h, root, pts, w = 0.0215) => { const pj = (p, o) => { const v = sub(p, C), l = len(...v); return surf(Math.atan2(v[0], v[2]), Math.asin(v[1] / l), o); }, nr = norm(sub(root, C)); for (const [az, el] of pts) { const a = surf(az * D, el * D, 0.004), d = norm(sub(a, root)), tgt = add(root, sub(d, [nr[0] * dot(d, nr), nr[1] * dot(d, nr), nr[2] * dot(d, nr)]), 0.012), m = (q) => [0, 1, 2].map((e) => mix(a[e], tgt[e], q)); h.lock([a, pj(m(0.33), 0.0135), pj(m(0.7), 0.014), tgt], w, 0.0075, { blunt: true, root: 0.25, seg: 14, ao: 0.95 }); } };
    const rim = (s, lo = -36) => { const o = []; for (let i = 0; i < 6; i++) { const az = mix(66, 176, i / 5); o.push([s * az, az < 92 ? mix(26, -6, ss(66, 92, az)) : mix(-6, lo, ss(92, 125, az))]); } for (let i = 0; i < 6; i++) { const u = mix(48, 172, i / 5); o.push(u <= 90 ? [s * 4, u] : [s * 176, 180 - u]); } return o; };
    const tail = (h, T, B, n, r0, w, prof, dropF) => { const m = T.length - 1, at = (t) => { const q = t * m, i = Math.min(m - 1, q | 0), f = q - i; return [0, 1, 2].map((e) => mix(T[i][e], T[i + 1][e], f)); }; for (let i = 0; i < n; i++) { const c = i === n - 1, a = (i / (n - 1)) * 2 * Math.PI, r = c ? 0 : r0, L = 1 - 0.12 * h.R() - (i % 2) * 0.07, off = (rr) => [Math.cos(a) * rr, 0, Math.sin(a) * rr]; h.lock(prof.map(([t, rr]) => add(at(t * L), off(r * rr))), w, 0.0095, { bones: B, bt: (t) => clamp((t * L - 0.1) / 0.9, 0, 1), axis: (P) => add(P, off(-0.03 - 1e-4)), root: 0.6, p: 3.2, seg: 20, ao0: 0.8, hat: dropF, curl: 10 }); } };
    out.push(style('hair_twin', (h) => {
      h.capMesh(faceLine(40, -8, -34), 0.011);
      for (const s of [1, -1]) {
        const root = surf(s * 112 * D, 26 * D, 0.012), T = [root, add(root, [s * 0.036, 0.004, -0.008]), add(root, [s * 0.066, -0.05, -0.014]), add(root, [s * 0.078, -0.14, -0.012]), add(root, [s * 0.07, -0.23, -0.002]), add(root, [s * 0.052, -0.31, 0.008])], drop = (p) => [p[0] + s * 0.004, p[1] - 0.05, p[2]];
        gather(h, root, rim(s)); const B = h.chain('hairTwin' + (s > 0 ? 'L' : 'R'), T.slice(1));
        tail(h, T, B, 10, 0.021, 0.018, [[0, 0.3], [0.14, 0.7], [0.32, 1.12], [0.55, 1.15], [0.78, 0.85], [1, 0.35]], drop); h.extra.push({ kind: 'tie', pos: add(root, [s * 0.011, 0.001, -0.002]), n: norm(sub(T[1], T[0])), r: 0.0145, drop });
      }
      sideLocks(h, 0.075, 'hairSide');
    }));
    out.push(style('hair_braid', (h) => {
      h.capMesh(faceLine(40, -8, -34), 0.011);
      for (const s of [1, -1]) {
        const root = surf(s * 104 * D, -20 * D, 0.012), T = [root, add(root, [s * 0.012, -0.03, 0.006]), add(root, [s * 0.016, -0.085, 0.02]), add(root, [s * 0.01, -0.15, 0.034]), add(root, [s * 0.002, -0.215, 0.044])], B = h.chain('hairSide' + (s > 0 ? 'L' : 'R'), T.slice(1)), at = (t) => { const q = clamp(t, 0, 1) * 4, i = Math.min(3, q | 0), f = q - i; return [0, 1, 2].map((e) => mix(T[i][e], T[i + 1][e], f)); };
        gather(h, root, rim(s, -38), 0.022);
        const N = 9; for (let i = 0; i < N; i++) for (const z of [1, -1]) { const t0 = 0.03 + (i + (z > 0 ? 0 : 0.5)) * (0.84 / N), k2 = 1 - 0.35 * (i / N), a = at(t0), b2 = at(t0 + 0.075), c2 = at(t0 + 0.14); h.lock([add(a, [z * 0.013 * k2, 0.002, 0.001]), add(b2, [z * 0.0085 * k2, 0, 0.0065]), add(c2, [-z * 0.004 * k2, 0, 0.004])], 0.0098 * k2, 0.0085 * k2, { fine: false, bones: B, bt: (t) => clamp(t0 + t * 0.14, 0, 1), axis: (P) => add(P, [0, 0, -0.03]), prof: (t) => Math.pow(Math.sin(Math.PI * clamp(t * 0.92 + 0.05, 0, 1)), 0.55), seg: 9, ring: 10, hat: (p) => p }); }
        const e = at(0.87); for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI, o = (r) => [Math.cos(a) * r, 0, Math.sin(a) * r]; h.lock([add(e, o(0.002)), add(add(e, [0, -0.02, 0.003]), o(0.008)), add(add(e, [0, -0.052, 0.004]), o(0.003))], 0.0075, 0.005, { fine: false, bones: B, bt: () => 1, axis: (P) => add(P, o(-0.03)), root: 0.5, seg: 9, ring: 8, hat: (p) => p }); }
        h.extra.push({ kind: 'tie', pos: e, n: norm(sub(T[4], T[3])), r: 0.0085, drop: (p) => p });
      }
      sideLocks(h, 0.06);
    }));
    out.push(style('hair_bun', (h) => {
      h.capMesh(faceLine(40, -8, -34), 0.011); const root = surf(180 * D, 44 * D, 0.012), n = norm(sub(root, C)), pts = [];
      for (let i = 0; i < 17; i++) { const az = mix(62, 298, i / 16), q = Math.abs(az - 180); pts.push([az, q < 70 ? -36 : mix(-14, 28, ss(80, 118, q))]); } gather(h, root, pts, 0.0225);
      const u = norm(cross(n, [1, 0, 0])), v = cross(n, u), R0 = 0.041, c0 = add(root, n, 0.026), drop = (p) => [p[0], p[1] - 0.06, p[2] - 0.012];
      for (let i = 0; i < 11; i++) { const a0 = (i / 11) * 2 * Math.PI, P = []; for (let k2 = 0; k2 <= 6; k2++) { const t = k2 / 6, lat = mix(-1.05, 1.42, t), a = a0 + t * 1.7, r = R0 * Math.cos(lat); P.push(add(add(add(c0, u, Math.cos(a) * r), v, Math.sin(a) * r), n, R0 * 0.82 * Math.sin(lat))); } h.lock(P, 0.0155, 0.0085, { fine: false, axis: () => c0, root: 0.7, p: 3, seg: 16, hat: drop, curl: 8 }); }
      h.extra.push({ kind: 'tie', pos: add(root, n, 0.004), n, r: 0.03, drop }); sideLocks(h, 0.085, 'hairSide');
    }));
    out.push(style('hair_short', (h) => {
      h.capMesh(faceLine(42, -8, -38)); crown(h, { n: 14, a0: 78, a1: 282, endEl: -41, off: 0.011, w: 0.026, th: 0.009, ao: 0.8 });
      for (const [n, el, d, up] of [[13, 30, 44, 0.016], [11, 54, 50, 0.02]]) for (let i = 0; i < n; i++) { const az = 72 + ((i + 0.5) / n) * 216 + jit(h.R, 5), k2 = 0.8 + 0.4 * h.R(); h.lock(path([[az, el + 26, 0.012], [az + 3, el + 6, 0.0225], [az + 6, el - d * 0.4, 0.0225], [az + 8, el - d * 0.9, 0.012 + up * 0.5 * k2]]), 0.0225, 0.0105, { p: 2.2, root: 0.75, seg: 13 }); }
      for (const s of [1, -1]) for (let i = 0; i < 3; i++) h.lock(path([[s * (44 + i * 12), 66, 0.012], [s * (62 + i * 11), 36, 0.0185], [s * (71 + i * 11), 6, 0.018], [s * (68 + i * 11), -20 - i * 3, 0.0125], [s * (61 + i * 11), -33 - i * 2, 0.0075]]), 0.0155, 0.0085, { p: 2.6, root: 0.7, seg: 16 });
    }));
    const temple = (h) => { for (const s of [1, -1]) for (const [a0, a1, e, w] of [[32, 53, 2, 0.017], [38, 62, -8, 0.0185], [48, 71, -4, 0.0185]]) h.lock(path([[s * a0, 66, 0.011], [s * mix(a0, a1, 0.7), 42, 0.0155], [s * a1, 18, 0.0135], [s * (a1 + 1), e, 0.0085]]), w, 0.0065, { p: 2.6, root: 0.7, seg: 15, ao: 0.95 }); };
    const under = (h) => { for (const s of [1, -1]) for (const [a0, a1, e] of [[22, 28, 25], [29, 37, 21], [36, 46, 16], [43, 54, 10]]) h.lock(path([[s * a0, 68, 0.009], [s * mix(a0, a1, 0.6), 48, 0.0105], [s * a1, 32, 0.0095], [s * (a1 + 1), e, 0.007]]), 0.0185, 0.005, { p: 3, root: 0.8, seg: 13, ao: 0.86 }); }; // 毛束のすき間から、おでこが抜けて見えないように
    const topTuft = (h) => { for (let i = 0; i < 9; i++) { const az = mix(-96, 96, i / 8); h.lock(path([[az, 89, 0.0125], [az, 77, 0.017], [az * 0.98, 62, 0.0135], [az * 0.96, 47 + jit(h.R, 3), 0.006]]), 0.0215, 0.0075, { p: 2.4, root: 0.75, seg: 12, ridge: 0.2 }); } };
    // 前髪（後ろ髪と自由に組み合わせる）
    out.push(style('hairf_sweep', (h) => { under(h); bangs(h, sweep); temple(h); topTuft(h); }));
    out.push(style('hairf_sweepr', (h) => { under(h); bangs(h, sweep.map(([a, t, w, f]) => [-a, t, w, -f]).reverse(), { lift: 0.01, th: 0.0085 }); temple(h); topTuft(h); }));
    out.push(style('hairf_full', (h) => { under(h); temple(h); topTuft(h);
      bangs(h, [[-56, -8, 0.0135, -20], [-45, 0, 0.0165, -16], [-31, 3, 0.0175, -11], [-17, 5, 0.0175, -6], [-3, 5, 0.0175, 0], [11, 5, 0.0175, 5], [25, 4, 0.0175, 10], [39, 2, 0.017, 15], [52, -5, 0.0145, 19]], { th: 0.008 });
    }));
    out.push(style('hairf_thin', (h) => { under(h); temple(h); topTuft(h); bangs(h, [[-54, -14, 0.0125, -20], [-43, -2, 0.0125, -15], [-29, 9, 0.0085, -11], [-19, 5, 0.0085, -7], [-9, 9, 0.008, -3], [1, 5, 0.0085, 1], [11, 9, 0.008, 4], [21, 5, 0.0085, 8], [31, 9, 0.0085, 11], [44, -2, 0.0125, 15], [55, -14, 0.0125, 20]], { th: 0.005, lift: 0.005 }); }));
    out.push(style('hairf_part', (h) => { topTuft(h); for (const s of [1, -1]) [[62, -16, 0.0155, 0.013], [54, -8, 0.0175, 0.016], [44, 1, 0.0175, 0.018], [33, 9, 0.017, 0.0195], [23, 19, 0.0155, 0.0205]].forEach(([az, tip, w, o], i) => h.lock(path([[s * 4, 70 - i * 3, 0.012], [s * (9 + i * 0.5), 57 - i * 1.5, 0.024], [s * mix(az, 18, 0.42), 40, 0.026], [s * (az + 3), mix(tip, 30, 0.42), o + 0.004], [s * (az - 2), tip, o - 0.005]]), w, 0.0085, { p: 2.6, root: 0.7, seg: 18, ridge: 0.2 })); temple(h); }));
    out.push(style('hairf_none', (h) => { temple(h); for (let i = 0; i < 13; i++) { const az = mix(-68, 68, i / 12), A = Math.abs(az); h.lock(path([[az, mix(41, 24, ss(54, 68, A)), 0.004], [az * 0.99, 50, 0.0165], [az * 0.94, 64, 0.0195], [az * 0.9, 78, 0.0195], [az * 0.8, 89, 0.014]]), 0.0205, 0.0075, { blunt: true, root: 0.55, seg: 13, ridge: 0.2 }); } }));
  } else {
    const nape = (h, off = 0.011) => crown(h, { n: 13, a0: 72, a1: 288, endEl: -38, off, w: 0.026, th: 0.0085 });
    const burns = (h) => { for (const s of [1, -1]) for (let i = 0; i < 2; i++) h.lock(path([[s * (60 + i * 14), 44, 0.012], [s * (68 + i * 14), 18, 0.012], [s * (72 + i * 13), -4 - i * 4, 0.008], [s * (72 + i * 12), -17 - i * 8, 0.003]]), 0.0125, 0.0055, { p: 2.6, root: 0.7, ao: 0.92 }); };
    // ショート（無造作スパイク）
    out.push(style('hair_short', (h) => {
      h.capMesh(faceLine(50, 0, -36), 0.008); nape(h); burns(h);
      // 毛先を浮かせた束を 3 段に重ねる
      for (const [n, el, d, up, w, tw] of [[13, 24, 30, 0.026, 0.023, 8], [12, 44, 34, 0.036, 0.024, 14], [8, 66, 38, 0.044, 0.024, 20]]) for (let i = 0; i < n; i++) { const az = 58 + ((i + 0.5) / n) * (el > 60 ? 360 : 244) + jit(h.R, 6), k2 = 0.8 + 0.4 * h.R(); h.lock(path([[az, el + 24, 0.01], [az + tw * 0.4, el + 8, 0.024], [az + tw * 0.8, el - d * 0.35, 0.02 + up * 0.28 * k2], [az + tw * 1.2, el - d * 0.8, 0.012 + up * 0.62 * k2]]), w, 0.0125, { p: 1.7, root: 0.75, seg: 12, ridge: 0.22 }); }
      for (const [az, tip, w, from, o] of [[-60, 6, 0.0145, -40, 0.02], [-46, 4, 0.0175, -30, 0.024], [-31, 8, 0.0185, -18, 0.028], [-15, 4, 0.019, -4, 0.03], [2, 10, 0.0185, 12, 0.031], [18, 5, 0.018, 26, 0.03], [34, 9, 0.0175, 38, 0.027], [49, 4, 0.016, 48, 0.023], [61, 0, 0.013, 54, 0.018]]) h.lock(path([[from, 70, 0.014], [from * 0.9, 56, o + 0.012], [from * 0.4 + az * 0.6 + 4, 38, o + 0.012], [az + 5, tip + 14, o + 0.002], [az - 2, tip, o * 0.62]]), w, 0.0115, { p: 1.9, root: 0.75, seg: 18, ridge: 0.2 });
    }));
    // センターパート
    out.push(style('hair_center', (h) => {
      h.capMesh(faceLine(45, -4, -36), 0.012, { ao: 1 }); nape(h, 0.014); 
      for (const s of [1, -1]) { [[64, -20, 0.018, 0.013], [55, -9, 0.0185, 0.0155], [44, -3, 0.0185, 0.018], [32, 3, 0.018, 0.02], [s > 0 ? 20 : 22, s > 0 ? 9 : 5, 0.0165, 0.022]].forEach(([az, tip, w, o], i) => h.lock(path([[s * 4 + 5, 67 - i * 3, 0.012], [s * (10 + i * 0.5) + 4, 55 - i * 1.5, 0.031], [s * mix(az, 18, 0.4), 37, 0.033], [s * (az + 3), mix(tip, 30, 0.4), o + 0.006], [s * (az - 3), tip, o - 0.004]]), w, 0.0095, { p: 2.6, root: 0.7, seg: 18, ridge: 0.2 }));
        for (let i = 0; i < 4; i++) h.lock(path([[s * (20 + i * 12), 72, 0.012], [s * (52 + i * 11), 48, 0.021], [s * (68 + i * 12), 16, 0.0205], [s * (70 + i * 13), -12, 0.0125], [s * (70 + i * 13), -27 + i * 2, 0.006]]), 0.0175, 0.009, { p: 3, root: 0.7, seg: 16 }); }
      crown(h, { n: 9, a0: 92, a1: 268, endEl: -24, off: 0.018, w: 0.0275, th: 0.0095 });
    }));
    // 後ろ結び
    out.push(style('hair_tied', (h) => {
      h.capMesh(faceLine(43, -2, -36), 0.01);
      const root = surf(180 * D, 6 * D, 0.012), pj = (p, o) => { const v = sub(p, C), l = len(...v); return surf(Math.atan2(v[0], v[2]), Math.asin(v[1] / l), o); };
      for (let i = 0; i < 21; i++) { const az = -152 + (i / 20) * 304, A = Math.abs(az), e0 = A < 58 ? 42 : A < 92 ? mix(42, 2, ss(58, 88, A)) : mix(2, -36, ss(92, 130, A)); const a = surf(az * D, e0 * D, 0.005), tgt = add(root, [Math.sin(az * D) * 0.012, Math.cos(az * D) * 0.012, 0.004]); const top = A < 85; const mid = top ? surf(az * 0.85 * D, 72 * D, 0.021) : null; const w = top ? 0.021 : 0.019; const u = 22 * (1 - A / 90); h.lock(top ? [a, surf(az * D, (e0 + 15) * D, 0.0225 + 0.006 * ss(60, 0, A)), mid, surf((180 - (180 - A) * 0.35) * Math.sign(az || 1) * D, 50 * D, 0.017), tgt] : [a, pj([0, 1, 2].map((q) => mix(a[q], tgt[q], 0.35)), 0.0145), pj([0, 1, 2].map((q) => mix(a[q], tgt[q], 0.7)), 0.015), tgt], w, 0.008, { blunt: true, root: 0.3, seg: 18, ao: 0.96, ridge: 0.2 }); }
      // 前へ流した長めの前髪（左分け）
      for (const [az, tip, w, from, o] of [[-62, -14, 0.014, 10, 0.014], [-52, -4, 0.0175, 14, 0.018], [-39, 4, 0.0185, 18, 0.022], [-25, 9, 0.0185, 22, 0.025], [-10, 13, 0.0175, 26, 0.027], [6, 18, 0.016, 30, 0.026], [37, 14, 0.016, 32, 0.024], [49, 3, 0.017, 34, 0.02], [61, -10, 0.014, 38, 0.014]]) h.lock(path([[from, 69, 0.016], [mix(from, az, 0.16), 58, o + 0.012], [mix(from, az, 0.5), 42, o + 0.011], [mix(from, az, 0.86), tip + 13, o + 0.002], [az, tip, o * 0.62]]), w, 0.0105, { p: 2, root: 0.75, seg: 18, ridge: 0.2 });
      const T = [root, add(root, [0, 0.002, -0.03]), add(root, [0, -0.04, -0.052]), add(root, [0.002, -0.1, -0.05]), add(root, [0.004, -0.15, -0.038])], B = h.chain('hairTail', [T[1], T[2], T[3], T[4]]);
      const at = (t) => { const q = t * 4, i = Math.min(3, q | 0), f = q - i; return [0, 1, 2].map((e) => mix(T[i][e], T[i + 1][e], f)); };
      for (let i = 0; i < 8; i++) { const a = (i / 7) * 2 * Math.PI, r = i === 7 ? 0 : 0.012, L = 1 - 0.2 * h.R(), off = (rr) => [Math.cos(a) * rr, Math.sin(a) * rr * 0.7, Math.sin(a) * rr * 0.6]; h.lock([[0, 0.4], [0.2, 0.9], [0.5, 1.2], [0.8, 0.8], [1, 0.3]].map(([t, rr]) => add(at(t * L), off(r * rr))), 0.0125, 0.008, { bones: B, bt: (t) => clamp((t - 0.15) / 0.85, 0, 1), axis: (P) => add(P, off(-0.03 - 1e-4)), p: 3, seg: 16, hat: (p) => p }); }
      burns(h);
      h.extra.push({ kind: 'tie', pos: add(root, [0, 0, -0.01]), n: norm(sub(T[1], T[0])), r: 0.0115, drop: (p) => p });
    }));
    // ウルフ・ベリーショート・パーマ
    out.push(style('hair_wolf', (h) => {
      h.capMesh(faceLine(50, 0, -38), 0.008); burns(h);
      const zb = -0.1, B = h.chain('hairBack', [[0, cy + 0.02, zb], [0, cy - 0.04, zb - 0.004], [0, cy - 0.1, zb - 0.002]]);
      for (let i = 0; i < 13; i++) { const az = mix(92, 268, (i + 0.5) / 13) + jit(h.R, 3), p = path([[az, 40, 0.012], [az, 12, 0.0165], [az, -16, 0.016]]), e = p[2], y = cy - 0.04 - 0.032 * h.R(); h.lock([...p, [e[0] * 0.86, cy + 0.0, e[2] + 0.004], [e[0] * 0.84, y, e[2] - 0.008 + 0.012 * h.R()]], 0.0195, 0.0085, { p: 2.2, root: 0.7, seg: 16, bones: B, bt: (t) => clamp((t - 0.5) / 0.5, 0, 1) }); }
      for (const [n, el, d, up, w, tw] of [[13, 26, 36, 0.024, 0.023, -7], [11, 46, 38, 0.03, 0.024, -12], [8, 68, 40, 0.036, 0.024, -16]]) for (let i = 0; i < n; i++) { const az = 62 + ((i + 0.5) / n) * (el > 60 ? 360 : 236) + jit(h.R, 6), k2 = 0.8 + 0.4 * h.R(); h.lock(path([[az, el + 22, 0.01], [az + tw * 0.4, el + 6, 0.022], [az + tw * 0.8, el - d * 0.4, 0.019 + up * 0.25 * k2], [az + tw * 1.2, el - d * 0.85, 0.01 + up * 0.5 * k2]]), w, 0.0115, { p: 1.8, root: 0.75, seg: 12, ridge: 0.2 }); }
      for (const [az, tip, w, from, o] of [[62, -14, 0.0145, 30, 0.018], [51, -3, 0.0175, 26, 0.022], [38, 3, 0.0185, 20, 0.025], [24, 8, 0.0185, 14, 0.027], [9, 3, 0.0185, 6, 0.028], [-7, 9, 0.018, -4, 0.028], [-22, 3, 0.0175, -14, 0.026], [-37, 7, 0.0175, -22, 0.024], [-50, 0, 0.016, -30, 0.021], [-61, -12, 0.0135, -38, 0.016]]) h.lock(path([[from, 70, 0.014], [from, 56, o + 0.01], [mix(from, az, 0.6), 38, o + 0.01], [az - 3, tip + 14, o + 0.002], [az, tip, o * 0.6]]), w, 0.0105, { p: 2, root: 0.75, seg: 18, ridge: 0.2 });
    }));
    out.push(style('hair_buzz', (h) => {
      h.capMesh(faceLine(47, 4, -36), 0.007, { ao: 0.95 });
      for (const [n, el, l, o, a0, a1] of [[24, 57, 15, 0.0135, -58, 58], [26, 45, 15, 0.0125, -58, 58], [30, 34, 19, 0.0105, 60, 300], [30, 14, 19, 0.0095, 74, 286], [26, -6, 18, 0.0085, 98, 262], [22, -23, 15, 0.007, 108, 252], [22, 54, 18, 0.0135, 60, 300], [13, 72, 16, 0.015, 0, 360]]) for (let i = 0; i < n; i++) { const az = mix(a0, a1, (i + 0.5) / n) + jit(h.R, 3), f = Math.abs(az) < 59 ? 1 : 0, dl = jit(h.R, 5); h.lock(path(f ? [[az * 0.9, el + l, 0.012], [az * 0.97, el + l * 0.4, o + 0.006], [az, el - 6 + jit(h.R, 2), o + 0.0045]] : [[az, el + l * 0.7 + dl, o - 0.003], [az + 2, el + dl, o + 0.002], [az + 4, el - l * 0.75 + dl, o]]), 0.0125, 0.0062, { fine: false, p: 1.8, root: 0.8, seg: 7, ring: 8, ridge: 0.2 }); }
    }));
    out.push(style('hair_curl', (h) => {
      h.capMesh(faceLine(47, 0, -36), 0.01); nape(h); burns(h);
      const ring = (az, el, o, r, w) => { const c0 = surf(az * D, el * D, o), n = norm(sub(c0, C)), u = norm(cross(n, [0, 1, 0.01])), v = cross(n, u), a0 = h.R() * 6.28, sg = h.R() > 0.5 ? 1 : -1, P = []; for (let i = 0; i <= 6; i++) { const t = i / 6, a = a0 + sg * t * 4.9, q = r * mix(1.15, 0.55, t); P.push(add(add(add(c0, u, Math.cos(a) * q), v, Math.sin(a) * q), n, 0.004 + 0.011 * Math.sin(t * Math.PI))); } h.lock(P, w, 0.0085, { fine: false, axis: (p) => add(p, n, -0.03), p: 2.2, root: 0.6, seg: 14, ring: 10, ridge: 0.22 }); };
      for (const [n, el, a0, a1] of [[12, 28, -60, 60], [11, 41, -64, 64], [10, 54, -60, 60], [16, 12, 72, 288], [17, 27, 68, 292], [15, 42, 62, 298], [13, 56, 60, 300], [13, 68, 0, 360], [8, 80, 0, 360], [2, 88, 0, 360], [12, -7, 98, 262]]) for (let i = 0; i < n; i++) ring(mix(a0, a1, (i + 0.5) / n) + jit(h.R, 4), el + jit(h.R, 4), 0.019, 0.0145 + 0.004 * h.R(), 0.0108);
    }));
  }
  return out;
}
