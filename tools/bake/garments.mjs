// 服・靴・帽子・手袋。どれも素体の SDF を膨らませて作るので体に必ず沿う。
// zone: [差し色Aの境界距離, 差し色Bの境界距離]（負=内側）
import { capsule, ellipsoid, box, sphere, loft, smin, smax, ss, clamp, len, mix, add, sub, norm, cross, pchip } from './sdf.mjs';
import { gradient } from './mesher.mjs';

const FAR = 0.05;
export function makeGarments(b) {
  const { F, J, S, cy, hz } = b, A = Math.abs;
  const yB = F ? 0.985 : 1.045;               // ベルトの高さ
  const cut = F ? (z) => 1.311 - 0.36 * z : (z) => 1.427 - 0.38 * z; // 襟ぐりの平面
  const cutX = (x, z) => cut(z) + ss(F ? 0.052 : 0.068, F ? 0.1 : 0.125, Math.abs(x)) * 0.07; // 肩は切らない
  // 袖ぐり: 腕の付け根を抜く（正=布の外）
  const hole = (x, y, z, grow = 0.012, t0 = -0.004) => -Math.max(b.arm(x, y, z, grow), t0 - b.armT(x, y, z));
  const sx = F ? 1 : 1.18, footK = F ? 1 : 1.17;
  const TX = [-0.72, -0.72], bounds = { min: [-0.62, 0.8, -0.24], max: [0.62, cy + 0.06, 0.24] };
  const ang = (x, z) => Math.atan2(x, z);

  // 上半身の布。off(y) と しわ
  const wrinkle = (x, y, z, amp) => {
    const a = A(x), th = ang(x, z), w = ss(yB + 0.13, yB + 0.02, y);
    const pit = Math.exp(-((a - (F ? 0.115 : 0.15)) ** 2 + (y - (F ? 1.2 : 1.3)) ** 2) / 0.004);
    return amp * (w * (0.55 * Math.sin(th * 17 + Math.sin(y * 34) * 1.3) + 0.45 * Math.sin(th * 9 - y * 60)) + pit * 0.9 * Math.sin((y * 0.8 + a) * 150));
  };
  const armWr = (x, y, z, t, amp) => { const e = S.arm[0]; return amp * Math.exp(-(((t - e) / 0.07) ** 2)) * Math.sin(t * 190 + z * 60) + amp * 0.8 * ss(e + 0.1, b.armLen, t) * Math.sin(t * 230 - z * 50); };

  function top({ off, ease = 0.012, tS, sOff, neck = 0, hem = yB - 0.05, wr = 0.0014, blouse = true, extra, rib = 0.017, cuff = 0.0055, hollow = true, k = 0.032 }) {
    const o = (y) => off + ease * (blouse ? ss(yB + 0.17, yB + 0.05, y) * ss(yB - 0.012, yB + 0.032, y) : ss(yB + 0.2, yB, y) * 0.7) + (blouse ? 0 : 0);
    const under = (y) => 0.0065 + 0.0055 + 0.0125 * ss(yB + 0.17, yB + 0.05, y); // 中に着る服より必ず外側
    const oo = blouse ? o : (y) => Math.max(o(y), under(y));
    return (x, y, z) => {
      let d = b.upper(x, y, z, oo(y) + (tS < 0 && off > 0.01 ? 0.0052 * ss(-0.075, -0.02, b.armT(x, y, z)) * ss(0.06, 0.03, b.arm(x, y, z)) : 0)) - (wr ? wrinkle(x, y, z, wr) : 0);
      if (tS > 0) {
        const t = b.armT(x, y, z);
        if (t > -0.12) {
          let q = b.arm(x, y, z, sOff(t)) + (wr ? armWr(x, y, z, t, wr * 0.9) : 0);
          q = smax(q, t - tS, 0.004);
          d = smin(d, q, k);
          if (hollow && t > tS - 0.04) d = smax(d, -Math.max(b.arm(x, y, z, sOff(t) - cuff), tS - 0.03 - t), 0.0015);
        }
      } else if (tS < 0) { // ノースリーブ
        d = smax(d, hole(x, y, z, -tS * 0.01, off > 0.01 ? -0.012 : -0.006), 0.004);
      }
      d = smax(d, y - cutX(x, z) - neck, 0.004);
      d = smax(d, hem - y, 0.003);
      return extra ? extra(d, x, y, z) : d;
    };
  }
  const uvTop = (x, y, z, r) => {
    const t = b.armT(x, y, z), arm = t > 0.012 && b.arm(x, y, z) < b.upper(x, y, z) + 0.004;
    const reg = r ?? (arm ? (x > 0 ? 1 : 2) : 0);
    if (!reg) return [(ang(x, z + 0.01) / (2 * Math.PI)) * 0.8, y, 0, 0.8];
    const up = (x * (reg === 1 ? 1 : -1) - J.leftUpperArm[0]) * b.armUp[0] + (y - J.leftUpperArm[1]) * b.armUp[1];
    return [(Math.atan2(z - J.leftUpperArm[2], up) / (2 * Math.PI)) * 0.24, 1.2 - t, reg, 0.24];
  };
  const placketB = (y0, y1, w) => (x, y, z) => (z < 0 ? FAR : Math.max(A(x) - w, y0 - y, y - y1));
  const surfZ = (f, x, y) => { let lo = 0.02, hi = 0.2; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; f(x, y, m) < 0 ? (lo = m) : (hi = m); } return lo; };

  // 折り襟（帯をめくり返した形）。shirt は貫通防止に使う
  function collar(shirt, { stand = F ? 0.024 : 0.03, fall = F ? 0.034 : 0.042, gap = 0.26, point = F ? 0.026 : 0.03, r0 = 0.007 } = {}) {
    const nu = 120, prof = 19, P = [], uv = [], idx = [], base = (x, y, z) => smin(b.upper(x, y, z, 0.0065), b.arm(x, y, z, 0.0085 + 0.009 * ss(0, 0.12, b.armT(x, y, z))), 0.032);
    for (let i = 0; i <= nu; i++) {
      const s = i / nu, th = gap + s * (2 * Math.PI - 2 * gap), f = Math.pow(A(Math.cos(th / 2)), 3.2), open = Math.pow(A(Math.cos(th / 2)), 14);
      const sn = Math.sin(th), cs = Math.cos(th);
      const at = (off, dy) => { // 首の楕円から off 離れた点
        const cz = J.neck[2]; let lo = 0.02, hi = 0.12; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2, z = cz + m * cs; b.upper(m * sn, cut(z) + dy, z, 0) < off ? (lo = m) : (hi = m); }
        const z = cz + lo * cs; return [lo * sn, cut(z) + dy, z];
      };
      const col = [];
      for (let j = 0; j < prof; j++) {
        const t = j / (prof - 1); let p;
        if (t < 0.36) { const q = t / 0.36; p = at(r0 + 0.002 + 0.002 * q, -0.012 + (stand * (1 - 0.3 * f) + 0.012) * q); }
        else {
          const q = (t - 0.36) / 0.64, L = fall + point * f, sd = stand * (1 - 0.3 * f);
          p = at(r0 + 0.004, sd); const w = 0.0055 * Math.sin(Math.min(q * 4, 1) * Math.PI * 0.5) + 0.019 * q;
          p[0] += sn * w + Math.sign(sn) * f * 0.012 * q; p[2] += cs * w; p[1] += 0.003 * Math.sin(Math.min(q * 5, 1) * Math.PI) - L * q;
          for (let k = 0; k < 30; k++) { const d = base(...p), lim = 0.0034 + 0.0098 * ss(0, 0.4, q); if (d > lim) break; p = add(p, gradient(base, ...p, 0.006), Math.max(0.0006, (lim - d) * 0.8)); }
        }
        col.push(p);
      }
      col.forEach((p, j) => { P.push(...p); uv.push(s * 0.4, 1.2 + j * 0.006); });
      if (i) for (let j = 0; j < prof - 1; j++) { const a = (i - 1) * prof + j, c = i * prof + j; idx.push(a, c + 1, c, a, a + 1, c + 1); }
    }
    for (let it = 0; it < 14; it++) { const Q = P.slice(); for (let i = 1; i < nu; i++) for (let j = 7; j < prof; j++) for (let e = 0; e < 3; e++) { const a = (i * prof + j) * 3 + e; P[a] = Q[a] * 0.5 + (Q[a - prof * 3] + Q[a + prof * 3]) * 0.25; } } // 横方向にならす
    return thicken(P, idx, uv, 0.0024);
  }
  // 立ち襟
  function standCollar(h, { off = 0.007, flare = 0.004, solid = false } = {}) {
    return (x, y, z) => {
      const c = y - cut(z), o = off + flare * ss(0, h, c);
      const d = b.upper(x, y, z, o); return smax(solid ? d : smax(d, -(d + 0.0062), 0.002), Math.max(c - h, -0.02 - c), 0.0035);
    };
  }

  // ズボン
  function pants({ hem, off, hemOff, belt = true, cuff = 0, wr = 0.0013, wall = 0.0058 }) {
    const lo = (y) => mix(hemOff, off, ss(hem, Math.min(hem + 0.42, b.crotch), y));
    const gusset = ellipsoid([0, b.crotch + 0.012, -0.01], [0.04, 0.034, 0.08]);
    const f = (x, y, z) => {
      const th = ang(A(x) - 0.08, z);
      const w = wr * (ss(b.crotch - 0.12, b.crotch - 0.01, y) * Math.sin(y * 120 + A(x) * 90) * ss(0.13, 0.03, A(x)) + (hem < 0.4 ? Math.exp(-(((y - J.leftLowerLeg[1]) / 0.07) ** 2)) * Math.sin(y * 150 + th * 2) + 1.6 * ss(0.3, 0.1, y) * Math.sin(y * 170 + th * 1.5) : 0));
      let d = smin(b.torso(x, y, z, off + 0.0015), b.leg(x, y, z, lo(y)) - w, 0.03);
      if (y < b.crotch) d = smax(d, 0.0016 - A(x), 0.004);
      d = smin(d, gusset(x, y, z), 0.04); // 股の当て布（脚の間に穴を開けない）
      d = smax(d, hem - y, 0.004);
      const inner = b.leg(x, y, z, lo(y) - wall);
      if (y < hem + 0.05) d = smax(d, -Math.max(inner, y - hem - 0.035), 0.0015);
      if (cuff) d = Math.min(d, Math.max(b.leg(x, y, z, lo(y) + 0.003), -b.leg(x, y, z, lo(y) - 0.003), y - hem - cuff, hem - y));
      const wb = Math.max(yB - 0.032 - y, y - yB - 0.002);
      if (belt) d = smin(smax(d, y - yB, 0.003), smax(b.torso(x, y, z, off + 0.005), wb, 0.003), 0.002);
      else d = smax(d, y - yB, 0.003);
      return d;
    };
    return f;
  }
  const uvLeg = (x, y, z, r) => {
    const reg = r ?? (y > b.crotch ? 0 : x > 0 ? 1 : 2);
    if (!reg) return [(ang(x, z) / (2 * Math.PI)) * 0.8, y, 0, 0.8];
    return [(Math.atan2(x - (reg === 1 ? 1 : -1) * 0.08, z) / (2 * Math.PI)) * 0.4, y, reg, 0.4];
  };
  const beltZ = (x, y) => Math.max(yB - 0.0315 - y, y - yB - 0.01);
  const legBounds = (hem) => ({ min: [-0.24, hem - 0.01, -0.2], max: [0.24, yB + 0.02, 0.2] });

  const P = [];
  const polo = top({ off: 0.0065, tS: F ? 0.118 : 0.15, sOff: (t) => 0.0075 + (F ? 0.0095 : 0.011) * ss(0, 0.12, t), extra: (d, x, y, z) => {
    const p = placketB(cut(0.05) - (F ? 0.1 : 0.12), 9, 0.0125)(x, y, z);
    return d - 0.0016 * ss(0.0012, -0.0012, p);
  } });
  const btnY = [0.03, 0.058, 0.086].map((d) => cut(0.05) - d * (F ? 1 : 1.12));
  const withButtons = (f) => { const c = btnY.map((y) => ellipsoid([0, y, surfZ(f, 0, y) + 0.0006], [0.0042, 0.0042, 0.0016])); return (x, y, z) => { let d = f(x, y, z); if (A(x) < 0.03 && z > 0) for (const q of c) d = Math.min(d, q(x, y, z)); return d; }; };
  const btnZone = (x, y, z) => (z < 0 ? FAR : Math.min(...btnY.map((q) => len(x, y - q) - 0.0046)));
  const poloB = withButtons(polo), tS0 = F ? 0.118 : 0.15;
  P.push({ name: 'top_polo', f: poloB, cover: polo, bounds, uv: uvTop, zone: (x, y, z) => { const t = b.armT(x, y, z); return [Math.max(tS0 - 0.016 - t, b.arm(x, y, z) - 0.04), btnZone(x, y, z)]; }, sub: [{ name: 'top_polo__collar', mesh: () => collar(polo) }] });
  const slv = withButtons(top({ off: 0.006, tS: -1, extra: (d, x, y, z) => d - 0.0016 * ss(0.0012, -0.0012, placketB(cut(0.05) - (F ? 0.1 : 0.12), 9, 0.0125)(x, y, z)) }));
  P.push({ name: 'top_sleeveless', f: slv, bounds, uv: (x, y, z) => uvTop(x, y, z, 0), zone: (x, y, z) => { return [-(hole(x, y, z, 0.01, -0.006) + 0.009), btnZone(x, y, z)]; }, sub: [{ name: 'top_sleeveless__collar', mesh: () => collar(slv) }] });
  const tL = b.armLen - 0.012;
  const mockCol = standCollar(F ? 0.036 : 0.042, { off: 0.0042, flare: 0.0008, solid: true });
  const mock0 = top({ off: 0.0045, ease: 0.008, tS: tL, sOff: (t) => 0.0045 + 0.002 * ss(0.05, 0.3, t), wr: 0.0011, hollow: false });
  P.push({ name: 'top_mock', f: (x, y, z) => smin(mock0(x, y, z), mockCol(x, y, z), 0.006), cover: mock0, bounds, uv: uvTop, zone: (x, y, z) => {
    const t = b.armT(x, y, z), up = (A(x) - J.leftUpperArm[0]) * b.armUp[0] + (y - J.leftUpperArm[1]) * b.armUp[1];
    // 肩から袖へ流れる 2 本線
    const s = t > 0.0 && b.arm(x, y, z) < 0.02 && up > 0 ? A(A(z - J.leftUpperArm[2]) - 0.0075) - 0.0035 : FAR;
    return [Math.max(s, -0.0 + (t - tL + 0.02)), Math.min(0.006 - (y - cutX(x, z)), Math.max(tL - 0.022 - t, b.arm(x, y, z) - 0.03))];
  } });

  // Tシャツ（丸首・ゆったり）
  const SHX = Math.abs(J.leftUpperArm[0]), neckR = (x, z) => (len(x / (F ? 0.078 : 0.094), (z - J.neck[2] - 0.014) / (F ? 0.074 : 0.09)) - 1) * 0.08, tT = F ? 0.135 : 0.17, tee = top({ off: 0.0068, tS: tT, sOff: (t) => 0.0095 + (F ? 0.013 : 0.015) * ss(0, 0.13, t), wr: 0.0019, neck: 0.03, extra: (d, x, y, z) => smax(d, -Math.max(neckR(x, z), cut(z) - 0.05 - y), 0.004) });
  P.push({ name: 'top_tee', f: tee, cover: (x, y, z) => (y > cut(z) - 0.12 ? Math.max(tee(x, y, z), 0.034 - neckR(x, z)) : tee(x, y, z)), bounds, uv: uvTop, zone: (x, y, z) => { const t = b.armT(x, y, z); return [Math.min(y > cut(z) - 0.06 ? neckR(x, z) - 0.0125 : FAR, Math.max(tT - 0.012 - t, b.arm(x, y, z) - 0.045, SHX + 0.02 - Math.abs(x))), FAR]; } });

  // ── 水着 ── スポーツタイプ。肩ひもは太め、股ぐりは浅め
  const fill = ellipsoid([0, b.crotch + 0.008, -0.022], [0.036, 0.026, 0.094]);
  const suit = (o) => (x, y, z) => { const d = smin(b.upper(x, y, z, o), b.leg(x, y, z, o), 0.03); return y < b.crotch + 0.1 ? smin(d, fill(x, y, z), 0.04) : d; };
  const legCut = (x, z) => { const u = Math.max(0, A(x) - 0.02), f = mix(0.3, 0.5, ss(-0.05, 0.05, z)); return b.crotch - 0.014 + f * (Math.hypot(u, 0.02) - 0.02) + 1.7 * u * u; }; // 脚の付け根の線
  const swimW = 0.0042;
  let under2 = null;
  if (F) {
    const strap = (x, y, z) => { // 正=布の外: 前後の襟ぐりと袖ぐり
      const scoop = z > -0.005 ? 1.236 : 1.215, u = (A(x) - 0.0) / 0.052, v = (1.33 - y) / (1.33 - scoop);
      return Math.max(v < 1 ? (1 - Math.hypot(Math.min(u, 9), v < 0 ? 0 : v)) * 0.05 : (1 - Math.hypot(u, v)) * 0.05, hole(x, y, z, 0.022, -0.02));
    };
    const band = (name, low, w) => { const s0 = suit(swimW), e = (x, y, z) => Math.max(strap(x, y, z), low(x, y, z)); P.push({ name, f: (x, y, z) => smax(s0(x, y, z), e(x, y, z), 0.003), shell: [s0, 0.0058], res: 0.0021, bounds: { min: [-0.24, 0.76, -0.24], max: [0.24, cy + 0.02, 0.24] }, w, uv: (x, y, z) => uvTop(x, y, z, 0), zone: (x, y, z) => [-(e(x, y, z) + 0.008), Math.min(A(A(x) - 0.092 - 0.02 * ss(1.0, 0.9, y) + 0.018 * ss(0.98, 1.06, y) * ss(1.16, 1.08, y)) - 0.004, FAR)] }); };
    band('top_onepiece', (x, y, z) => legCut(x, z) - y, { noArm: true, soft: 0.04 });
    { // ビキニ: 三角タイプとフリルタイプ
      const s0 = suit(swimW), sb = { min: [-0.24, 1.08, -0.24], max: [0.24, cy + 0.02, 0.24] }, under = (y) => A(y - 1.1175) - 0.0085;
      const line = (x, y, z, bk = 1.115) => Math.max(A(A(x) - mix(0.068, 0.07, ss(1.2, 1.29, y))) - 0.0062, (z > -0.02 ? 1.18 : bk) - y); // 肩ひも
      const cup = (x, y, z) => { const a = A(x), u = (a - 0.0655) / 0.0575, v = (y - 1.168) / 0.062; return z < 0.01 ? 0.05 : (Math.hypot(u * (1 + 0.28 * Math.max(0, v)), v) - 1) * 0.05; };
      const tri = (x, y, z) => smin(Math.min(under(y), line(x, y, z)), cup(x, y, z), 0.012);
      const ban = (x, y, z) => Math.min(Math.max(A(y - 1.158) - 0.05 + 0.028 * ss(0.02, -0.05, z), -9), line(x, y, z, 1.15));
      const mk = (e) => (x, y, z) => smax(s0(x, y, z), e(x, y, z), 0.0025);
      P.push({ name: 'top_bikini', noCover: true, f: mk(tri), shell: [s0, 0.0058], bounds: sb, res: 0.0018, w: { noArm: true }, uv: (x, y, z) => uvTop(x, y, z, 0), zone: (x, y, z) => [Math.min(-(tri(x, y, z) + 0.0055), Math.max(line(x, y, z) - 0.002, 1.225 - y)), FAR] });
      const ruf = (x, y, z) => { const t = clamp((1.205 - y) / 0.066, 0, 1), th = Math.atan2(x, z), o = 0.004 + t * (0.011 + 0.0045 * Math.sin(th * 24)); return smax(A(suit(swimW + o)(x, y, z)) - 0.0024, Math.max(y - 1.205, 1.139 + 0.003 * Math.sin(th * 24) - y), 0.0015); };
      P.push({ name: 'top_frill', noCover: true, f: (x, y, z) => smin(mk(ban)(x, y, z), y > 1.12 && y < 1.22 ? ruf(x, y, z) : FAR, 0.002), bounds: sb, res: 0.0017, w: { noArm: true }, uv: (x, y, z) => uvTop(x, y, z, 0), zone: (x, y, z) => [Math.max(A(y - 1.146 - 0.003 * Math.sin(Math.atan2(x, z) * 24)) - 0.0035, -(s0(x, y, z) - 0.006)), FAR] });
      // ボトム: 両脇にリボン
      const yt = yB - 0.036, sy = yt - 0.017, e = (x, y, z) => { const a = A(x); return Math.max(y - yt - 0.006 * ss(0.03, 0.14, a), legCut(x, z) + 0.014 * ss(0.05, 0.12, a) - y); };
      let ex = 0.1; while (s0(ex, sy, -0.01) < 0 && ex < 0.25) ex += 0.0005;
      const lp = [[0.022, 0.012], [-0.022, 0.012], [0.012, -0.034], [-0.013, -0.03]].map(([dz, dy], i) => (i < 2 ? ellipsoid([ex + 0.005, sy + dy * 0.55, -0.01 + dz * 0.62], [0.0036, 0.0085, 0.0135]) : capsule([ex + 0.002, sy, -0.01], [ex + 0.009, sy + dy, -0.01 + dz], 0.0024, 0.0036))), knot = ellipsoid([ex + 0.004, sy, -0.01], [0.0055, 0.0065, 0.0055]);
      const bow = (x, y, z) => { const a = A(x); if (a < 0.09) return FAR; let d = knot(a, y, z); for (const q of lp) d = smin(d, q(a, y, z), 0.002); return d; };
      under2 = (tp) => { const e2 = (x, y, z) => Math.max(y - tp + 0.02, legCut(x, z) - y), sh = 0.013, bw = (x, y, z) => bow(A(x) - sh, y - tp + 0.028 + sy - 0.0, z); return { f: (x, y, z) => Math.min(smax(s0(x, y, z), e2(x, y, z), 0.0025), bw(x, y, z)), shell: [(x, y, z) => (bw(x, y, z) < 0.004 ? 0 : s0(x, y, z)), 0.0058], bounds: { min: [-0.25, 0.76, -0.24], max: [0.25, tp + 0.02, 0.24] }, res: 0.002, w: { noArm: true, noLeg: false, soft: 0.04 }, uv: (x, y, z) => [(ang(x, z) / (2 * Math.PI)) * 0.8, y, 0, 0.8], zone: (x, y, z) => [bw(x, y, z) - 0.001, FAR] }; };
      { // リゾートビキニ: 首にかけるひも・四角い金具・上辺のフリル・紺の切り替え
        const top2 = (a) => 1.206 - 0.014 * Math.exp(-((a / 0.024) ** 2)), sx = (y) => mix(0.074, 0.073, ss(1.2, 1.3, y));
        // 首にかけるひも: 肩を越えて、背中で V 字に合わさる
        const halter = (x, y, z) => { const a = A(x); return z > -0.022 ? Math.max(A(a - sx(y)) - 0.0055, 1.12 - y, y - 1.345) : Math.max(A(a - 0.07 * clamp((y - 1.25) / 0.06, 0, 1)) - 0.0085, 1.245 - y, y - 1.345); };
        const bodice = (x, y, z) => z > -0.03 ? Math.max(y - top2(A(x)) - 0.0, 1.109 - y) : Math.max(A(y - 1.119) - 0.0105, 1.1 - y);
        const e3 = (x, y, z) => Math.min(smax(bodice(x, y, z), z > -0.03 ? -(z + 0.03) * 0.5 + (y - 1.128) * 0.4 : -1, 0.01), halter(x, y, z)), f3 = mk(e3);
        const ruf2 = (x, y, z) => { if (z < -0.02) return FAR; const a = A(x), yt2 = top2(a) + 0.007, t = clamp((yt2 - y) / 0.043, 0, 1), th = Math.atan2(x, z), wv = Math.sin(th * 26), o = 0.0045 + t * (0.013 + 0.006 * wv); return smax(A(suit(swimW + o)(x, y, z)) - 0.0024, Math.max(y - yt2, yt2 - 0.043 + 0.0035 * wv - y, -z - 0.005), 0.0015); };
        const ring = (x, y, z) => { const a = A(x) - 0.0735, b2 = y - 1.232, q = Math.max(A(a) - 0.0125, A(b2) - 0.011), i = Math.max(A(a) - 0.0078, A(b2) - 0.0063); return z < 0 ? FAR : smax(Math.max(q, -i), A(suit(swimW + 0.003)(x, y, z)) - 0.0024, 0.001); };
        P.push({ name: 'top_resort', noCover: true, f: (x, y, z) => Math.min(smin(f3(x, y, z), y > 1.13 && y < 1.23 ? ruf2(x, y, z) : FAR, 0.0015), y > 1.21 && y < 1.25 ? ring(x, y, z) : FAR), bounds: sb, res: 0.0017, w: { noArm: true }, uv: (x, y, z) => uvTop(x, y, z, 0), zone: (x, y, z) => { const a = A(x), rf = y > 1.13 ? ruf2(x, y, z) : FAR, rg = y > 1.21 && y < 1.25 ? ring(x, y, z) : FAR; if (rg < 0.001) return [FAR, rg - 0.001]; if (rf < 0.0008) return [FAR, FAR]; return [Math.min(halter(x, y, z), A(y - 1.1185) - 0.0095), z > 0 ? Math.max(a - 0.068, y - 1.2, 1.128 - y) : FAR]; } });
      }
      { // ひも結びの三角ビキニ: 首の後ろ・背中・腰の両脇で結び、ひもの端が垂れる
        const out = (dir, y, o) => { let r = 0.03; const zc = -0.01; while (suit(o)(dir[0] * r, y, zc + dir[1] * r) < 0 && r < 0.3) r += 0.0005; return [dir[0] * r, y, zc + dir[1] * r]; };
        const cord = (pts, r0) => { const q = pts.slice(1).map((p2, i) => capsule(pts[i], p2, r0, i === pts.length - 2 ? r0 * 1.25 : r0)); return (x, y, z) => { let d = FAR; for (const f of q) d = smin(d, f(x, y, z), 0.0006); return d; }; };
        const tail = (dir, y0, len2, sway, o = 0.0062) => cord(Array.from({ length: 11 }, (_, i) => { const t = i / 10, a = Math.atan2(dir[0], dir[1]) + sway * Math.sin(t * 5.2) * (0.35 + 0.65 * t); return out([Math.sin(a), Math.cos(a)], y0 - t * len2, o); }), 0.0019);
        const knotAt = (dir, y) => { const c = out(dir, y, 0.0062); return ellipsoid(c, [0.0068, 0.0062, 0.0062]); }, all = (fs) => (x, y, z) => { let d = FAR; for (const f of fs) d = smin(d, f(x, y, z), 0.0012); return d; };
        const yA = 1.238, tc = (x, y, z) => { if (z < 0.01) return 0.05; const a = A(x), v = clamp((y - 1.119) / (yA - 1.119), 0, 1), w = 0.0615 * Math.pow(1 - v, 0.72) + 0.003, m = 0.0675 + 0.0015 * v; return Math.max((A(a - m) - w) * 0.8, y - yA, 1.117 - y); };
        const nk = (x, y, z) => { const a = A(x); return z > -0.022 ? Math.max(A(a - mix(0.069, 0.0735, ss(yA, 1.3, y))) - 0.0036, 1.2 - y, y - 1.345) : Math.max(A(a - 0.07 * clamp((y - 1.25) / 0.06, 0, 1)) - 0.0052, 1.247 - y, y - 1.345); };
        const tb = (x, y, z) => Math.min(A(y - 1.1175) - 0.0036, nk(x, y, z)), et = (x, y, z) => smin(tb(x, y, z), tc(x, y, z), 0.004);
        const sG = (x, y, z) => s0(x, y, z) - (z > 0.02 && y < 1.15 ? 0.0011 * Math.sin(A(x) * 1150) * ss(1.148, 1.122, y) * ss(1.114, 1.12, y) : 0); // 下辺の寄せひだ
        const bk = [0, -1], tie = all([knotAt(bk, 1.25), tail([0.05, -1], 1.25, 0.1, 0.16), tail([-0.06, -1], 1.25, 0.075, -0.2), knotAt(bk, 1.1175), tail([0.07, -1], 1.1175, 0.075, 0.13), tail([-0.07, -1], 1.1175, 0.06, -0.13)]);
        const edge = (x, y, z) => Math.min(-(tc(x, y, z) + 0.0032), Math.max(tb(x, y, z), -FAR));
        P.push({ name: 'top_bikini_tie', noCover: true, f: (x, y, z) => Math.min(smax(sG(x, y, z), et(x, y, z), 0.002), z < 0 ? tie(x, y, z) : FAR), shell: [(x, y, z) => (z < 0 && tie(x, y, z) < 0.004 ? 0 : s0(x, y, z)), 0.0058], bounds: { ...sb, min: [-0.24, 1.0, -0.24] }, res: 0.0016, w: { noArm: true }, uv: (x, y, z) => uvTop(x, y, z, 0), zone: (x, y, z) => [Math.min(edge(x, y, z), z < 0 ? tie(x, y, z) - 0.001 : FAR), FAR] });
        const ys = yt - 0.012, eb = (x, y, z) => { const a = A(x); return Math.min(Math.max(y - yt + 0.012 - 0.004 * ss(0.03, 0.12, a), legCut(x, z) + 0.034 * ss(0.05, 0.13, a) - y), Math.max(A(y - ys + 0.006) - 0.0038, 0.1 - a)); }; // 腰の横は細いひも
        const sd = [[1, 0.02], [-1, 0.02]], tieB = all(sd.flatMap(([q, w]) => [knotAt([q, w], ys - 0.006), tail([q, w + 0.1], ys - 0.006, 0.12, 0.12 * q), tail([q, w - 0.1], ys - 0.006, 0.095, -0.13 * q)]));
        P.push({ name: 'bottom_bikini_tie', noCover: true, f: (x, y, z) => Math.min(smax(s0(x, y, z), eb(x, y, z), 0.0022), A(x) > 0.08 ? tieB(x, y, z) : FAR), shell: [(x, y, z) => (A(x) > 0.08 && tieB(x, y, z) < 0.004 ? 0 : s0(x, y, z)), 0.0058], bounds: { min: [-0.26, 0.76, -0.24], max: [0.26, yt + 0.02, 0.24] }, res: 0.0016, w: { noArm: true, soft: 0.04 }, uv: (x, y, z) => [(ang(x, z) / (2 * Math.PI)) * 0.8, y, 0, 0.8], zone: (x, y, z) => [Math.min(-(eb(x, y, z) + 0.0034), A(x) > 0.08 ? tieB(x, y, z) - 0.001 : FAR), FAR] });
      }
      P.push({ name: 'bottom_bikini', noCover: true, f: (x, y, z) => Math.min(smax(s0(x, y, z), e(x, y, z), 0.0025), bow(x, y, z)), shell: [(x, y, z) => (bow(x, y, z) < 0.004 ? 0 : s0(x, y, z)), 0.0058], bounds: { min: [-0.24, 0.76, -0.24], max: [0.24, yt + 0.02, 0.24] }, res: 0.0018, w: { noArm: true, soft: 0.04 }, uv: (x, y, z) => [(ang(x, z) / (2 * Math.PI)) * 0.8, y, 0, 0.8], zone: (x, y, z) => [Math.min(-(e(x, y, z) + 0.005), bow(x, y, z) - 0.001), FAR] });
    }
    band('top_swimtop', (x, y, z) => 1.112 - y, { noArm: true });
  }
  {
    const yt = yB - (F ? 0.03 : 0.02), s0 = suit(swimW), e = (x, y, z) => Math.max(y - yt, legCut(x, z) - y);
    if (F) P.push({ name: 'bottom_swim', f: (x, y, z) => smax(s0(x, y, z), e(x, y, z), 0.003), shell: [s0, 0.0058], res: 0.0021, bounds: { min: [-0.24, 0.76, -0.24], max: [0.24, yt + 0.02, 0.24] }, w: { noArm: true, soft: 0.04 }, uv: (x, y, z) => [(ang(x, z) / (2 * Math.PI)) * 0.8, y, 0, 0.8], zone: (x, y, z) => [y - yt > -0.014 ? -0.02 : -(e(x, y, z) + 0.006), FAR] });
  }

  // ── アウター ──
  const vneck = (x, y, z) => (z > -0.03 ? (y - (cut(0.05) - (F ? 0.125 : 0.145))) * 0.44 - A(x) * 1.0 : -FAR); // 正=V の内側
  const yVest = yB - 0.045;
  const vest0 = top({ off: 0.0135, ease: 0.006, tS: -1, hem: yVest, blouse: false, wr: 0.001 });
  const vestEdge = (x, y, z) => Math.max(vneck(x, y, z) * 0.85, y - cutX(x, z) + 0.012);
  const vest = (x, y, z) => { const e = vestEdge(x, y, z); return smax(vest0(x, y, z), e, 0.004) - 0.0012 * ss(-0.013, -0.011, Math.max(e, yVest - y - 0.012 + 0.0)); };
  P.push({ name: 'outer_vest', f: vest, bounds, uv: (x, y, z) => uvTop(x, y, z, 0), shell: [vest0, 0.011], zone: (x, y, z) => { const e = hole(x, y, z, 0.01, -0.012), m = Math.max(vestEdge(x, y, z), e, yVest - y - 0.012); return [-(m + 0.012), A(m + 0.0075) - 0.0016]; } });

  const yBl = yB - 0.07, bOff = 0.0165;
  const bl0 = top({ off: bOff, ease: 0.016, tS: tL, sOff: (t) => 0.0175 + 0.008 * Math.sin(clamp(t / tL, 0, 1) * Math.PI) - 0.0035 * ss(tL - 0.05, tL - 0.015, t), hem: yBl, blouse: false, wr: 0.0024, cuff: 0.0068 });
  const blCol = standCollar(F ? 0.034 : 0.04, { off: 0.0145, flare: 0.007 });
  const zipX = (x, y, z) => (z > 0 && y > cut(0.05) - 0.17 ? A(x) : FAR);
  const ribBl = (x, y, z) => { const t = b.armT(x, y, z); return Math.min(y - yBl - 0.03, Math.max(tL - 0.03 - t, b.arm(x, y, z) - 0.05)); };
  P.push({ name: 'outer_blouson', f: (x, y, z) => { let d = smin(bl0(x, y, z), blCol(x, y, z), 0.008); d += 0.0014 * ss(0.0035, 0.0015, zipX(x, y, z)); const r = ribBl(x, y, z); return d + 0.004 * ss(0.003, -0.003, r) * (y < yBl + 0.04 ? 1 : 0); }, cover: bl0, shell: [bl0, 0.0092], res: 0.002, bounds, uv: uvTop, zone: (x, y, z) => {
    const t = b.armT(x, y, z), yoke = Math.max(cut(z) - (F ? 0.092 : 0.11) - A(x) * 0.12 - y, 0);
    const up = Math.min(-(y - (cut(0) - (F ? 0.085 : 0.1) - A(x) * 0.25)), FAR);
    const arm = t > 0.0 && b.arm(x, y, z) < b.upper(x, y, z) + 0.004, u2 = arm ? Math.max(t - 0.075, up) : up; // 肩の切り替え
    return [u2, Math.min(zipX(x, y, z) - 0.0028, ribBl(x, y, z), A(u2) - 0.0022)];
  } });

  const yCd = yB - 0.085;
  const cd0 = top({ off: 0.0145, ease: 0.012, tS: tL - 0.02, sOff: (t) => (F ? 0.0215 : 0.0235) - 0.007 * ss(0.13, 0.24, t), hem: yCd, blouse: false, wr: 0.0016, cuff: 0.0058 });
  const front = (x, y, z) => (z > -0.02 ? 0.036 * sx + Math.max(0, (y - 1.13 * (F ? 1 : 1.085)) * 0.18) - 0.03 * ss(0.05, 0.2, yCd + 0.12 - y) * 0 - A(x) : -FAR); // 正=開き
  const cdE = (x, y, z) => Math.max(front(x, y, z), y - cutX(x, z) + 0.004);
  P.push({ name: 'outer_cardigan', f: (x, y, z) => smax(cd0(x, y, z), cdE(x, y, z), 0.004) - 0.0014 * ss(-0.02, -0.017, cdE(x, y, z)), bounds, shell: [cd0, 0.0065], uv: uvTop, zone: (x, y, z) => { const t = b.armT(x, y, z); return [Math.min(-(cdE(x, y, z) + 0.019), y - yCd - 0.02, Math.max(tL - 0.045 - t, b.arm(x, y, z) - 0.05)), FAR]; } });

  // ── ボトムス ──
  const side = (x, y, z) => { const cx = y > b.crotch + 0.06 ? 0 : 0.085; return A(x) > cx ? A(z - (y > b.crotch ? -0.01 : b.legAt(y)[3])) : FAR; };
  const pocket = (x, y, z) => (z > -0.02 && A(x) > 0.05 ? A((A(x) - (F ? 0.1 : 0.108)) * 0.8 + (y - (yB - 0.07)) * 0.45) - 0.0011 + (y < yB - 0.115 || y > yB - 0.034 ? 0.02 : 0) : FAR);
  const pt = pants({ hem: F ? 0.1 : 0.098, off: 0.0055, hemOff: F ? 0.017 : 0.021 });
  P.push({ name: 'bottom_pants', f: pt, bounds: legBounds(0.09), uv: uvLeg, zone: (x, y, z) => [Math.max(Math.min(pocket(x, y, z), side(x, y, z) - 0.006), y - yB + 0.033), beltZ(x, y)] });
  { // サーフパンツ（ひざ上丈・腰ひも・横の切り替え）
    const h = F ? 0.735 : 0.63, su = pants({ hem: h, off: 0.0085, hemOff: F ? 0.02 : 0.019, belt: false, wr: 0.002 }), kn = [-1, 1].flatMap((s) => { const y0 = yB - 0.016, zf = b.torsoAt(y0)[3] + b.torsoAt(y0)[1] + 0.0105; return [capsule([0, y0, zf], [s * 0.011, y0 - 0.052, zf + 0.004], 0.0021), capsule([0, y0, zf + 0.001], [s * 0.016, y0 - 0.009, zf + 0.002], 0.0021), capsule([s * 0.016, y0 - 0.009, zf + 0.002], [0, y0 - 0.002, zf + 0.002], 0.0019)]; });
    const cord = (x, y, z) => { let d = 9; for (const q of kn) d = Math.min(d, q(x, y, z)); return d; };
    P.push({ name: 'bottom_surf', f: (x, y, z) => { const d = su(x, y, z); return z > 0.04 && A(x) < 0.03 ? smin(d, cord(x, y, z), 0.001) : d; }, cover: su, bounds: legBounds(h), res: 0.0023, uv: uvLeg, zone: (x, y, z) => [Math.max(side(x, y, z) >= FAR ? FAR : side(x, y, z) - 0.03 - 0.02 * Math.sin(y * 24), y - yB + 0.03), Math.min(z > 0.04 && A(x) < 0.03 ? cord(x, y, z) - 0.0004 : FAR, A(y - h - 0.012) - 0.0028)] });
  }
  const shH = F ? 0.69 : 0.545;
  const st = pants({ hem: shH, off: 0.0065, hemOff: F ? 0.016 : 0.02, cuff: 0.022 });
  P.push({ name: 'bottom_shorts', f: st, bounds: legBounds(shH), uv: uvLeg, zone: (x, y, z) => [Math.min(pocket(x, y, z), y - shH - 0.021), beltZ(x, y)] });
  if (!F) {
    const jg = pants({ hem: 0.2, off: 0.008, hemOff: 0.012, cuff: 0, wr: 0.002 });
    P.push({ name: 'bottom_cropped', f: jg, bounds: legBounds(0.19), uv: uvLeg, zone: (x, y, z) => [Math.min(y - 0.2 - 0.03, side(x, y, z) - 0.011, pocket(x, y, z)), beltZ(x, y)] });
  } else {
    // プリーツスカート（パラメトリック）
    const skirt = (hem, flare, pleats, amp, tp = yB, zf) => {
      const nu = Math.max(160, pleats * 10), nv = 30, V = [], uv = [], idx = [], zone = [];
      const prof = pchip(zf ? [hem, hem + 0.03, hem + 0.07, tp - 0.045, tp] : [hem, hem + 0.1, 0.84, 0.9, 0.95, yB], zf ? [1, 0.72, 0.36, 0, 0] : [1, 0.62, 0.2, 0.05, 0.0, 0]);
      for (let j = 0; j <= nv; j++) { const y = tp - (tp - hem) * (j / nv) + (j === 0 ? 0.001 : 0); const w = prof(y), [ru, rw, , cw] = b.torsoAt(Math.max(y, 0.885));
        for (let i = 0; i <= nu; i++) {
          const u = i / nu, th = u * 2 * Math.PI + Math.PI, ph = (u * pleats) % 1, saw = ph < 0.72 ? ph / 0.72 : 1 - (ph - 0.72) / 0.28;
          const am = amp * ss(tp - (zf ? 0.046 : 0.035), tp - (zf ? 0.08 : 0.14), y), band = y > tp - (zf ? 0.046 : 0.033) ? 0.002 : 0;
          const wave = 0.006 * w * Math.sin(th * 5 + 1);
          const r = 0.0095 + band + (y < tp - 0.05 ? 0.004 : 0) + flare * w + am * (saw - 0.35) * (0.4 + 0.6 * w) + wave;
          const gl = Math.max(0, -Math.cos(th)) * 0.016 * Math.exp(-(((y - 0.885) / 0.07) ** 2));
          if (zf) { const yy = Math.max(y, 0.868), sn = Math.sin(th), cs = Math.cos(th); let lo = 0, hi = 0.26; for (let q = 0; q < 18; q++) { const m = (lo + hi) / 2; b.torso(sn * m, yy, cw + cs * m) < 0 ? (lo = m) : (hi = m); } V.push((lo + r) * sn, y, cw + (lo + r) * cs); } else V.push((ru + r) * Math.sin(th), y - 0.004 * w * Math.cos(th * 4), cw + (rw + r * 0.92 + gl) * Math.cos(th)); uv.push(u * 0.8, y); zone.push(zf ? zf(Math.sin(th) * (ru + r), y, Math.cos(th)) : [y - hem - 0.018 > 0 ? A(y - hem - 0.026) < 0.0 ? -1 : Math.min(FAR, y - hem - 0.018) : y - hem - 0.018, beltZ(0, y)]);
          if (i && j) { const a = (j - 1) * (nu + 1) + i - 1, c = j * (nu + 1) + i - 1; idx.push(a, c, c + 1, a, c + 1, a + 1); }
        } }
      return { position: V, uv, index: idx, zone, normal: normals(V, idx, (p) => { const k2 = p.map((q) => Math.round(q * 2e4)).join(); return k2; }) };
    };
    P.push({ name: 'bottom_skirt', drape: [yB, 0.655], mesh: () => skirt(0.655, 0.07, 22, 0.014), cover: (x, y, z) => Math.max(b.torso(x, y, z, 0.007), y - yB), w: { skirt: true, noArm: true } });
    P.push({ name: 'bottom_pareo', drape: [yB, 0.6], mesh: () => { // 巻きスカート風。片側が長い
      const m = skirt(0.6, 0.075, 7, 0.016), V = m.position; for (let i = 0; i < V.length; i += 3) { const q = ss(yB - 0.06, 0.6, V[i + 1]), a = Math.atan2(V[i], V[i + 2]); V[i + 1] += q * 0.13 * (0.5 + 0.5 * Math.cos(a - 0.9)); } m.zone = m.zone.map((z, i) => [((i / 3) | 0) >= 0 ? Math.floor(i / 161) >= 29 ? -0.02 : 0.02 : 0.02, 0.05]); m.normal = normals(V, m.index, (p) => p.map((q) => Math.round(q * 2e4)).join()); return m; }, cover: (x, y, z) => Math.max(b.torso(x, y, z, 0.007), y - yB), w: { skirt: true, noArm: true } });
    { // リゾートビキニのスカート: 幅広ベルト＋フリル。下に水着ボトムを重ねる
      const tp = yB - 0.04, z2 = (x, y, c) => { const a = A(x), belt = tp - 0.046 - y; return [Math.max(belt, c > 0 ? A(a - 0.062) - 0.0065 : 0.02), Math.max(belt, c > 0 ? a - 0.056 : 0.02)]; };
      P.push({ name: 'bottom_resort', drape: [tp - 0.02, 0.728], noCover: true, mesh: () => skirt(0.728, 0.062, 24, 0.014, tp, z2), w: { skirt: true, belt: 0.035, noArm: true }, sub: [{ name: 'bottom_resort__under', noCover: true, ...under2(tp) }] });
    }
    P.push({ name: 'bottom_midi', drape: [yB, 0.47], mesh: () => skirt(0.47, 0.105, 9, 0.02), cover: (x, y, z) => Math.max(Math.min(b.torso(x, y, z, 0.015), Math.max(b.leg(x, y, z, 0.012), 0.76 - y)), y - yB), w: { skirt: true, noArm: true } });
    P.push({ name: 'bottom_flare', drape: [yB, 0.665], mesh: () => skirt(0.665, 0.088, 9, 0.02), cover: (x, y, z) => Math.max(b.torso(x, y, z, 0.015), y - yB), w: { skirt: true, noArm: true } });
  }
  const bz = b.torsoAt(yB - 0.016), bzf = bz[3] + bz[1] + 0.0105;
  P.push({ name: 'buckle', f: (() => { const o = box([0, yB - 0.0155, bzf + 0.001], [0.021, 0.0155, 0.0028], 0.0025), i = box([0, yB - 0.0155, bzf + 0.003], [0.0145, 0.0095, 0.006], 0.002), p = capsule([-0.003, yB - 0.0155, bzf + 0.003], [0.019, yB - 0.0155, bzf + 0.0035], 0.0016); return (x, y, z) => Math.min(smax(o(x, y, z), -i(x, y, z), 0.001), p(x, y, z)); })(), bounds: { min: [-0.03, yB - 0.04, bzf - 0.01], max: [0.03, yB + 0.01, bzf + 0.02] }, res: 0.0009, error: 0.00015, w: { noArm: true, noLeg: true } });

  // ── 靴下 ──
  for (const [n, h, st2] of [['short', 0.155, 0], ['crew', 0.235, 1], ['high', F ? 0.435 : 0.46, 1]]) {
    const so = (x, y, z) => { let d = Math.min(b.leg(x, y, z, 0.0026), b.foot(x, y, z) - 0.002); const r = h * footK2(h) - y; d = Math.max(d, -r); return d - 0.0008 * ss(0.022, 0.018, r); };
    P.push({ name: 'socks_' + n, f: so, bounds: { min: [-0.17, 0.05, -0.12], max: [0.17, 0.5, 0.06] }, keep: (x, y) => y > 0.056, zone: (x, y) => { const r = h * footK2(h) - y; return [st2 ? A(r - 0.034) - 0.0045 : FAR, r - 0.02]; } });
  }
  function footK2(h) { return F || h > 0.4 ? 1 : 1.1; }

  // ── 靴 ──
  const an = J.leftFoot, tz = (t) => an[2] + 0.022 + t * footK, k = footK;
  const outline = loft({ o: [0, 0, 0], axis: [0, 0, 1], u: [1, 0, 0], w: [0, 1, 0], n: 2.7, slices: [[-0.074, 0.007, 0.02], [-0.066, 0.022, 0.031], [-0.045, 0.031, 0.039], [-0.015, 0.0325, 0.0395], [0.02, 0.0335, 0.036], [0.055, 0.0385, 0.029], [0.09, 0.0425, 0.0235], [0.12, 0.0405, 0.0205], [0.142, 0.031, 0.0165], [0.156, 0.013, 0.0095]].map(([t, u, w], i) => [tz(t), u * k, w * k, [0.07, 0.07, 0.0705, 0.071, 0.0725, 0.0765, 0.0795, 0.079, 0.077, 0.075][i] - 0.07 + an[0], (0.014 + w * 0.96) * k]) });
  const shoe = ({ shaft = 0, sole = 0.02, chunky = 0.004, lace = 4 }) => {
    const topY = 0.082 * k;
    const lc = Array.from({ length: lace }, (_, i) => { const q = i / (lace - 1), z = tz(0.022 + q * 0.043), y = (0.081 - q * 0.0175) * k; return [y, z]; });
    return (x0, y, z) => {
      const x = A(x0); let d = outline(x, y, z, 0);
      const heel = tz(-0.03);
      if (shaft) d = smin(d, Math.max(b.leg(x, y, z, 0.013 + 0.004 * ss(topY, shaft, y)), y - shaft, 0.05 - y), 0.02);
      // 履き口
      const mouth = shaft || topY + 0.012 * ss(0.0, -0.04, z - an[2]) * k - 0.004;
      d = smax(d, y - mouth, 0.006);
      d = smax(d, -Math.max(b.leg(x, y, z, shaft ? 0.0085 : 0.0065), mouth - 0.022 - y), 0.004);
      // べろ
      const tg = ellipsoid([an[0], topY + 0.004, tz(0.02)], [0.02 * k, 0.026 * k, 0.0065 * k])(x, y + (z - tz(0.02)) * 0.4, z);
      if (!shaft) d = smin(d, tg, 0.006);
      // 底
      const o2 = outline(x, 0.03 * k, z, chunky); let sl = Math.max(o2, -y, y - sole * k);
      sl = smax(o2, Math.max(-y, y - sole * k), 0.005);
      d = smax(d, 0.004 - y, 0.004); d = Math.min(d, sl);
      if (z > tz(0.0) && z < tz(0.09)) for (const [ly, lz] of lc) {
        const q = capsule([an[0] - 0.0125 * k, ly + 0.0005, lz], [an[0] + 0.0165 * k, ly + 0.0005, lz], 0.0021);
        d = Math.min(d, smin(q(x, y, z), q(x, y, z), 0.001));
      }
      return d;
    };
  };
  const lz = (x0, y, z, sole) => { const x = A(x0), q = z > tz(0.012) && z < tz(0.074); return Math.min(y - (sole - 0.0005) * k, 9); };
  const bs = (h) => ({ min: [-an[0] - 0.06 * k, -0.004, tz(-0.09)], max: [an[0] + 0.06 * k, h, tz(0.17)] });
  const shoeW = { shoe: true, noArm: true };
  const laceZ = (x0, y, z) => { const x = A(x0); let m = FAR; for (let i = 0; i < 4; i++) { const q = i / 3; m = Math.min(m, len(Math.max(A(x - an[0] - 0.002) - 0.014 * k, 0), y - (0.081 - q * 0.0175) * k - 0.0005, z - tz(0.022 + q * 0.043)) - 0.0029); } return m; };
  { // ビーチサンダル（幅広の甲バンド）
    const toeOut = (x, z, g) => outline(x, 0.03 * k, z, g);
    P.push({ name: 'shoes_slide', f: (x0, y, z) => { const x = A(x0), sl = smax(toeOut(x, z, 0.0035), Math.max(0.002 - y, y - 0.019 * k), 0.006); const o = Math.min(b.foot(x, y, z), b.leg(x, y, z)); const st = smax(smax(o - 0.0062, -(o - 0.0022), 0.001), Math.max(A(z - tz(0.05) + (y - 0.05) * 0.5) - 0.0265 * k, 0.012 - y, y - 0.064 * k), 0.005); return Math.min(smax(sl, -(o - 0.0008), 0.002), st); }, bounds: bs(0.1), res: 0.0014, w: shoeW, zone: (x, y, z) => [y - 0.0205 * k, FAR] });
  }
  P.push({ name: 'shoes_saddle', f: shoe({ sole: 0.021 }), bounds: bs(0.12), res: 0.0016, w: shoeW, zone: (x, y, z) => [Math.max(A(z - tz(0.018) + (y - 0.05) * 0.35) - 0.026 * k, 0.021 * k - y), Math.min(y - 0.0212 * k, laceZ(x, y, z))] });
  P.push({ name: 'shoes_sporty', f: shoe({ sole: 0.027, chunky: 0.006 }), bounds: bs(0.12), res: 0.0016, w: shoeW, zone: (x, y, z) => { const w1 = A((z - tz(-0.012)) * 0.9 - (y - 0.045 * k) * 0.8 - 0.0) - 0.005, w2 = A((z - tz(0.006)) * 0.9 - (y - 0.045 * k) * 0.8) - 0.005; return [Math.min(Math.max(Math.min(w1, w2), 0.03 * k - y, y - 0.075 * k), z - tz(-0.055)), Math.min(y - 0.0272 * k, laceZ(x, y, z))]; } });
  P.push({ name: 'shoes_hicut', f: shoe({ sole: 0.022, shaft: 0.165 * (F ? 1 : 1.12) }), bounds: bs(0.2), res: 0.0016, w: shoeW, zone: (x, y, z) => [Math.min(-(z - tz(0.108)), Math.max(-(z - tz(0.108)), 0.022 * k - y), -(y - 0.15 * (F ? 1 : 1.12))), Math.min(y - 0.0222 * k, laceZ(x, y, z))] });

  // ── グローブ（左手） ──
  const wT = b.armLen - 0.004;
  P.push({ name: 'glove', f: (x, y, z) => { const t = b.armT(x, y, z); const d = smin(b.handOnly(x, y, z), b.arm(x, y, z), 0.016) - 0.0021; return smax(d, wT - t, 0.002); }, cover: (x, y, z) => (x < 0 ? 1 : Math.max(wT + 0.004 - b.armT(x, y, z), smin(b.handOnly(x, y, z), b.arm(x, y, z), 0.016) - 0.004)), bounds: { min: [J.leftHand[0] - 0.03, J.leftHand[1] - 0.2 * S.hand, -0.12], max: [J.leftHand[0] + 0.19 * S.hand, J.leftHand[1] + 0.04, 0.12] }, res: 0.0013, error: 0.0002, zone: (x, y, z) => { const t = b.armT(x, y, z); return [Math.max(A(t - wT - 0.014) - 0.0085, z - 0.012, -0.026 - z), t - wT - 0.0035]; } });

  // ── 帽子 ──
  const H = (x, y, z, off) => b.skullD(x, y, z, off), hp = (z) => cy + 0.147 * b.hk + 0.2 * (z - hz), hatO = 0.0225;
  const hatW = { head: true }, hb = { min: [-0.2, cy + 0.06, -0.21], max: [0.2, cy + 0.33, 0.25] };
  const brimF = (len0, wd) => (x, y, z) => { const fz = z - hz - 0.06, o = (len((x) / wd, fz / len0) - 1) * Math.min(wd, len0); const yb = hp(0.095 + hz) + 0.004 - x * x * 3.6 - Math.max(0, z - hz - 0.09) * 0.2; return smax(smax(o, -fz + 0.0, 0.004), A(y - yb) * 0.93 - 0.0022, 0.002); };
  const inside = (x, y, z) => H(x, y, z, hatO - 0.0045);
  const domeS = (x, y, z, o) => H(x, y, z, o);
  const low = (x, y0, z) => Math.min(y0, mix(y0, hp(0.095 + hz) + 0.003 - x * x * 3.6 - Math.max(0, z - hz - 0.09) * 0.2, ss(hz + 0.005, hz + 0.095, z))); // つばの付け根まで、帯を下ろす
  const seam = (x, z) => { const a = ang(x, z + 0.008), s = Math.PI / 3; const q = ((a % s) + s) % s; return Math.min(q, s - q); };
  const cap = (x, y, z) => { let d = domeS(x, y, z, hatO) + 0.0016 * ss(0.022, 0.0, seam(x, z)) * ss(cy + 0.25, cy + 0.2, y); d = smax(d, low(x, hp(z), z) - y, 0.003); d = smax(d, -domeS(x, y, z, hatO - 0.0045), 0.002); const br = smax(brimF(0.138, 0.096)(x, y, z), -inside(x, y, z), 0.002); d = Math.min(d, br); return smin(d, ellipsoid([0, cy + 0.165 * b.hk + (F ? 0.087 : 0.09) + hatO + 0.0008, hz - 0.004], [0.0095, 0.0045, 0.0095])(x, y, z), 0.002); };
  P.push({ name: 'hat_cap', f: cap, bounds: hb, res: 0.0019, error: 0.00012, w: hatW, uv: (x, y, z) => [(ang(x, z) / (2 * Math.PI)) * 0.64, y, 0, 0.64], zone: (x, y, z) => { const br = brimF(0.138, 0.096)(x, y, z), out = inside(x, y, z); return [Math.min(br - 0.0016, len(x, z - hz + 0.004) - 0.0095 + (y < cy + S.headH + 0.012 ? 1 : 0)), len(x / 1.0, (y - cy - 0.196 * b.hk)) - 0.018 + (z < 0 ? 1 : 0)]; } });
  const visor = (x, y, z) => { const c = y - hp(z); let d = smax(H(x, y, z, hatO), Math.max(low(x, hp(z), z) - y, c - 0.032 - 0.006 * ss(0, 0.1, z)), 0.003); d = smax(d, -inside(x, y, z), 0.002); return Math.min(d, smax(brimF(0.108, 0.092)(x, y, z), -inside(x, y, z), 0.002)); };
  { // 花の髪飾り（ハイビスカス）とリボン
    const c0 = [-Math.sin(1.22) * 0.9, 0.5, Math.cos(1.22) * 0.9], n = norm(c0), o = add([0, cy + 0.118 * b.hk, hz - 0.008], n, F ? 0.123 : 0.128), v = norm([-n[0] * n[1], 1 - n[1] * n[1], -n[2] * n[1]]), u = [v[1] * n[2] - v[2] * n[1], v[2] * n[0] - v[0] * n[2], v[0] * n[1] - v[1] * n[0]], D3 = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const loc = (x, y, z) => { const d = [x - o[0], y - o[1], z - o[2]]; return [D3(d, u), D3(d, v), D3(d, n)]; };
    const petal = (x, y, z) => { const [a, c, w] = loc(x, y, z), r = len(a, c), th = Math.atan2(a, c), k2 = Math.abs(Math.cos(th * 2.5)), R2 = 0.034 * (0.42 + 0.58 * Math.pow(k2, 0.45)) + 0.0009 * Math.sin(th * 30); return smax(r - R2, A(w - 0.22 * r - 0.002 * Math.sin(th * 10) * r / 0.034) - 0.0013, 0.001); };
    const st = (x, y, z) => { const [a, c, w] = loc(x, y, z); return Math.min(capsule([0, 0, 0], [0.003, 0.005, 0.021], 0.0016, 0.0013)(a, c, w), sphere([0.0032, 0.0054, 0.0225], 0.0031)(a, c, w)); };
    const rib = (x, y, z) => { const [a, c, w] = loc(x, y, z); let d = FAR; for (const [s, L] of [[-1, 0.095], [0.5, 0.075]]) { const t = clamp(-c / L, 0, 1); d = Math.min(d, Math.max(A(a - s * (0.004 + 0.014 * t) - 0.003 * Math.sin(t * 7)) - 0.0062, A(w + 0.002 - 0.006 * Math.sin(t * 6) * t) - 0.0012, c, -c - L - s * 0.3 * a)); } return d * 0.8; };
    P.push({ name: 'hat_flower', f: (x, y, z) => Math.min(petal(x, y, z), st(x, y, z), rib(x, y, z)), bounds: { min: [-0.17, cy + 0.05, -0.08], max: [-0.03, cy + 0.26, 0.13] }, res: 0.0012, error: 0.0001, w: hatW, uv: (x, y) => [x, y, 0, 0.64], zone: (x, y, z) => { const [a, c] = loc(x, y, z); return [petal(x, y, z) < 0.0006 ? len(a, c) - 0.0125 : FAR, Math.min(st(x, y, z), petal(x, y, z) < 0.0006 ? FAR : rib(x, y, z)) - 0.0003]; } });
  }
  P.push({ name: 'hat_visor', f: visor, bounds: hb, res: 0.0017, error: 0.0001, w: hatW, uv: (x, y, z) => [(ang(x, z) / (2 * Math.PI)) * 0.64, y, 0, 0.64], zone: (x, y, z) => { const c = y - hp(z); return [brimF(0.108, 0.092)(x, y, z) - 0.0016, z > -0.05 ? A(c - 0.018) - 0.0045 : FAR]; } });
  const bucket = (x, y, z) => { const c = y - hp(z); let d = smax(domeS(x, y, z, hatO + 0.002), -c, 0.004); const r = H(x, hp(z), z, hatO), yb = hp(z) + 0.002 - Math.max(r, 0) * 0.55 - 0.004 * Math.sin(ang(x, z) * 3) * ss(0, 0.05, r); const br = smax(smax(r - 0.052, -r - 0.004, 0.003), A(y - yb) * 0.85 - 0.0021, 0.002); d = smin(d, br, 0.006); return smax(d, -domeS(x, y, z, hatO - 0.004), 0.002); };
  P.push({ name: 'hat_bucket', f: bucket, bounds: hb, res: 0.0022, w: hatW, uv: (x, y, z) => [(ang(x, z) / (2 * Math.PI)) * 0.64, y, 0, 0.64], zone: (x, y, z) => { const c = y - hp(z), r = H(x, y, z, hatO); return [r < 0.012 ? A(c - 0.02) - 0.011 : FAR, r > 0.03 ? 0.0465 - H(x, hp(z), z, hatO) : FAR]; } });
  // ベレー帽・麦わら帽子・ヘアバンド・リボン・ねこ耳
  const band2 = (w, o = F ? 0.031 : 0.036) => (x, y, z) => { const pl = z * 0.95 - (y - cy - 0.118 * b.hk) * 0.3 - 0.012; return smax(smax(H(x, y, z, o), -H(x, y, z, o - 0.006), 0.002), Math.max(A(pl) - w, cy + (F ? 0.055 : 0.1) - y), 0.002); };
  const hUV = (x, y, z) => [(ang(x, z) / (2 * Math.PI)) * 0.64, y, 0, 0.64];
  { const c1 = [0.018, cy + 0.222 * b.hk, hz - 0.018], e1 = ellipsoid(c1, [0.142, 0.05, 0.138]), beret = (x, y, z) => { const q = y - 0.16 * (x - c1[0]) - 0.1 * (z - c1[2]); let d = e1(x, q, z); d = smin(d, smax(H(x, y, z, hatO), Math.max(hp(z) + 0.004 - y, y - hp(z) - 0.05), 0.003), 0.012); d = smin(d, capsule([c1[0], c1[1] + 0.046, c1[2]], [c1[0] + 0.004, c1[1] + 0.066, c1[2]], 0.0034)(x, q, z), 0.004); d = smax(d, hp(z) + 0.004 - y, 0.003); return smax(d, -Math.max(H(x, y, z, hatO - 0.0045), y - hp(z) - 0.03), 0.002); };
    P.push({ name: 'hat_beret', f: beret, bounds: hb, res: 0.0022, w: hatW, uv: hUV, zone: (x, y, z) => [y - hp(z) - 0.02, FAR] }); }
  { const straw = (x, y, z) => { const r = H(x, hp(z), z, hatO), yb = hp(z) + 0.003 - Math.max(r, 0) * 0.13 + 0.004 * Math.sin(ang(x, z) * 2 + 1) * ss(0, 0.08, r); let d = smax(domeS(x, y, z, hatO + 0.003), hp(z) - y, 0.004); d = smin(d, smax(smax(r - 0.098, -r - 0.004, 0.003), A(y - yb) * 0.95 - 0.0022, 0.002), 0.005); return smax(d, -domeS(x, y, z, hatO - 0.004), 0.002); };
    P.push({ name: 'hat_straw', f: straw, bounds: { min: [-0.26, cy + 0.06, -0.27], max: [0.26, cy + 0.33, 0.27] }, res: 0.0024, w: hatW, uv: hUV, zone: (x, y, z) => { const r = H(x, y, z, hatO); return [r < 0.012 ? A(y - hp(z) - 0.021) - 0.0135 : FAR, FAR]; } }); }
  P.push({ name: 'hat_band', f: band2(0.0125), bounds: hb, res: 0.0018, w: hatW, uv: hUV, zone: (x, y, z) => [A(z * 0.95 - (y - cy - 0.118 * b.hk) * 0.3 - 0.012) - 0.004, FAR] });
  { const top0 = (() => { let lo = 0, hi = 0.4; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; H(0, cy + m, hz + 0.01, 0.022) < 0 ? (lo = m) : (hi = m); } return cy + lo; })(), zt = (y) => (0.012 + (y - cy - 0.118 * b.hk) * 0.3) / 0.95;
    const bn = band2(0.006), pt2 = (ax) => { let lo = 0, hi = 0.3; const n = [Math.sin(ax), Math.cos(ax)]; const at = (m) => { const y = cy + 0.118 * b.hk + n[1] * m; return [n[0] * m, y, clamp(zt(y), -0.07, 0.09)]; }; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; H(...at(m), F ? 0.03 : 0.0385) < 0 ? (lo = m) : (hi = m); } return at(lo); };
    const e = pt2(0.62), eP = pt2(0.82), bw = (x, y, z) => { const dx = x - e[0] + 0.012, dy = y - e[1] - 0.012, c = Math.cos(0.55), s2 = Math.sin(0.55), u = dx * c - dy * s2, v = dx * s2 + dy * c, w = z - e[2], q = A(u); return Math.min(ellipsoid([0.026, 0, 0], [0.027, 0.0175 + 0.0, 0.0085])(q, v + 0.004 * (q / 0.05), w), sphere([0, 0, 0.002], 0.0098)(u, v, w)) + 0.0011 * Math.sin(v * 420) * ss(0.045, 0.012, q); };
    P.push({ name: 'hat_ribbon', f: (x, y, z) => Math.min(bn(x, y, z), bw(x, y, z)), bounds: hb, res: 0.0017, error: 0.00013, w: hatW, uv: hUV, zone: (x, y, z) => [bw(x, y, z) > 0.001 ? -0.02 : 0.02, len(x - e[0] + 0.012, y - e[1] - 0.012) - 0.0105 + (bw(x, y, z) > 0.001 ? 1 : 0)] });
    const cone = (x, y, z, g) => { const a = A(x), c = Math.cos(0.42), s2 = Math.sin(0.42), dx = a - eP[0] + 0.012, dy = y - eP[1], u = dx * c - dy * s2, v = dx * s2 + dy * c, w = z - eP[2]; return smax(A(u) * 0.86 + (v - 0.062 + g * 1.6) * 0.5, Math.max(A(w + 0.12 * u * u * 8) - 0.0065 + 0.05 * Math.max(0, v), -v - 0.02), 0.006); };
    P.push({ name: 'hat_neko', f: (x, y, z) => { let d = Math.min(bn(x, y, z), cone(x, y, z, 0)); return smax(d, -Math.max(cone(x, y, z, 0.009), eP[2] + 0.0028 - z), 0.002); }, bounds: { min: [-0.2, cy + 0.06, -0.21], max: [0.2, cy + 0.37, 0.25] }, res: 0.0017, error: 0.00013, w: hatW, uv: hUV, zone: (x, y, z) => [cone(x, y, z, 0.0085) + (z > eP[2] + 0.001 ? 0 : 1), FAR] }); }
  // ── 小物 ── めがね・イヤリング
  { const eyeY = cy + (F ? 0.091 : 0.093) * b.hk, ex = F ? 0.041 : 0.0405, zF = surfZ((x, y, z) => b.skin(x, y, z), 0, cy + 0.07 * b.hk) + 0.004, wd = 0.0755, zS = (x) => zF - 1.5 * Math.max(0, A(x) - 0.012) ** 2, earZ = -0.012;
    const temple = [capsule([wd, eyeY + 0.011, zS(wd) - 0.001], [0.0945, eyeY + 0.007, 0.03], 0.0017), capsule([0.0945, eyeY + 0.007, 0.03], [0.0925, eyeY - 0.002, earZ - 0.012], 0.0017)];
    const mk = (name, shape, { solid, rim = 0.0021, bridge = 0.004 }) => { const f = (x, y, z) => { const a = A(x), s2 = shape(a - ex, y - eyeY + 0.003), dz = A(z - zS(x)); let d = smax(solid ? s2 : A(s2) - rim, dz - (solid ? 0.0016 : 0.002), 0.001); if (solid) d = Math.min(d, smax(A(s2) - rim, dz - 0.0026, 0.001)); const br = capsule([-0.012, eyeY + bridge, zF], [0.012, eyeY + bridge, zF], 0.0017)(x, y, z); d = Math.min(d, a < 0.02 ? smax(br, -s2, 0.0005) : FAR); d = Math.min(d, smax(Math.max(A(y - eyeY - 0.011) - 0.0024, dz - 0.002), Math.max(a - wd - 0.001, -s2), 0.0005)); for (const t of temple) d = Math.min(d, t(a, y, z)); return d; };
      P.push({ name: 'acc_' + name, f, bounds: { min: [-0.105, eyeY - 0.05, -0.04], max: [0.105, eyeY + 0.05, zF + 0.02] }, res: 0.0012, error: 0.0001, w: hatW, uv: (x, y) => [x, y, 0, 0.64], zone: (x, y, z) => [solid && z > 0.03 ? shape(A(x) - ex, y - eyeY + 0.003) + rim : FAR, FAR] }); };
    mk('round', (u, v) => len(u / 1.0, v) - 0.0275, {}); mk('square', (u, v) => smax(A(u) - 0.0285, A(v) - 0.0205, 0.012), { rim: 0.0026 });
    mk('sun', (u, v) => smax(A(u) - 0.0305 + 0.18 * Math.max(0, -v), A(v) - 0.022, 0.014), { solid: true });
    const eb = b.earC || [0.085, cy + 0.075, -0.01]; const drop = (x, y, z) => { const a = A(x) - (eb[0] + 0.003), q = y - eb[1] + 0.0235, w = z - eb[2] - 0.004; return Math.min(sphere([0, 0, 0], 0.0028)(a, q, w), capsule([0, 0, 0], [0.0008, -0.012, 0], 0.0007)(a, q, w), ellipsoid([0.0012, -0.0185, 0], [0.0056, 0.0072, 0.0056])(a, q, w)); };
    P.push({ name: 'acc_earring', f: drop, bounds: { min: [-0.12, eb[1] - 0.065, eb[2] - 0.02], max: [0.12, eb[1] + 0.0, eb[2] + 0.03] }, res: 0.0009, error: 0.00006, w: hatW, uv: (x, y) => [x, y, 0, 0.64], zone: (x, y) => [eb[1] - 0.0345 - y > 0 ? 0.02 : -0.02, FAR] }); }
  // ── あとから足した服（番号がずれないよう、必ず最後に足す） ──
  { // 長袖のボタンシャツ。すそは外に出す
    const yS = yB - 0.075, s0 = top({ off: 0.007, ease: 0.008, tS: tL, sOff: (t) => 0.0072 + (F ? 0.0045 : 0.005) * ss(0, 0.12, t) - 0.0042 * ss(tL - 0.07, tL - 0.03, t), hem: yS, blouse: false, wr: 0.0014, cuff: 0.004, extra: (d, x, y, z) => { const t = b.armT(x, y, z), cf = Math.max(tL - 0.042 - t, b.arm(x, y, z) - 0.05); return d - 0.0014 * ss(0.0012, -0.0012, placketB(0, 9, 0.013)(x, y, z)) - 0.0016 * ss(0.0015, -0.0015, cf); } });
    const n = 7, by = Array.from({ length: n }, (_, i) => cut(0.05) - 0.035 - i * (cut(0.05) - 0.035 - yS - 0.05) / (n - 1)), bt = by.map((y) => ellipsoid([0, y, surfZ(s0, 0, y) + 0.0006], [0.0042, 0.0042, 0.0016]));
    const bd = standCollar(F ? 0.019 : 0.023, { off: 0.0046, flare: 0.0008 }); P.push({ name: 'top_shirt', f: (x, y, z) => { let d = smin(s0(x, y, z), smax(bd(x, y, z), z > 0 ? 0.004 - A(x) : -FAR, 0.002), 0.004); if (A(x) < 0.03 && z > 0) for (const q of bt) d = Math.min(d, q(x, y, z)); return d; }, cover: s0, bounds, uv: uvTop, zone: (x, y, z) => { const t = b.armT(x, y, z); return [Math.max(tL - 0.04 - t, b.arm(x, y, z) - 0.05), z < 0 ? FAR : Math.min(...by.map((q) => len(x, y - q) - 0.0046))]; }, sub: [{ name: 'top_shirt__collar', mesh: () => collar(s0) }] });
  }
  { // 前を開けて着る、立ち襟のジャケット
    const yJ = yB - 0.12, jk0 = top({ off: 0.0142, ease: 0.024, tS: tL + 0.004, sOff: (t) => (F ? 0.0155 : 0.0157) + 0.0045 * Math.sin(clamp(t / tL, 0, 1) * Math.PI) + 0.002 * ss(tL - 0.05, tL, t), hem: yJ, blouse: false, wr: 0.0026, cuff: 0.0066 }), jc = standCollar(F ? 0.036 : 0.044, { off: 0.0165, flare: 0.012 });
    const op = (x, y, z) => (z > -0.02 ? 0.05 * sx + 0.02 * ss(yB + 0.2, yJ, y) - A(x) : -FAR), rag = (x, y, z) => { const t = b.armT(x, y, z); return A(t - 0.035 - (cutX(x, z) - y) * 0.1) - 0.0016; }; // 前の開きと、肩の縫い目
    const pk = (x, y, z) => (z > 0.02 ? A(len((A(x) - 0.115 * sx) * 0.9 - (y - yJ - 0.075) * 0.35, Math.max(0, A(y - yJ - 0.075) - 0.042))) - 0.0022 : FAR);
    P.push({ name: 'outer_jacket', f: (x, y, z) => smax(smin(jk0(x, y, z), jc(x, y, z), 0.008), op(x, y, z), 0.004) - 0.0016 * ss(-0.016, -0.013, op(x, y, z)) + 0.0012 * ss(0.002, -0.001, pk(x, y, z)), cover: (x, y, z) => Math.max(jk0(x, y, z), op(x, y, z), y - cutX(x, z) + 0.004), shell: [(x, y, z) => Math.min(jk0(x, y, z), FAR), 0.0088], res: 0.002, bounds, uv: uvTop, zone: (x, y, z) => { const t = b.armT(x, y, z), arm = Math.max(tL - 0.024 - t, b.arm(x, y, z) - 0.05); return [Math.min(arm, y - yJ - 0.022, y - cut(z) - 0.01 > 0 && b.arm(x, y, z) > 0.02 ? -0.01 : FAR), Math.min(A(op(x, y, z) + 0.0115) - 0.0022, pk(x, y, z))]; } });
  }
  { // すその広いパンツ
    const wd = pants({ hem: F ? 0.075 : 0.07, off: 0.012, hemOff: F ? 0.042 : 0.047, wr: 0.0014, wall: 0.0105 }); P.push({ name: 'bottom_wide', f: wd, bounds: legBounds(0.06), uv: uvLeg, zone: (x, y, z) => [Math.max(Math.min(pocket(x, y, z), side(x, y, z) - 0.0012), y - yB + 0.033), beltZ(x, y)] });
  }
  if (F) { // ベルトつきの水着ワンピース（スポーツタイプの形に、細いベルトと角の丸いバックル）
    const base = P.find((p) => p.name === 'top_onepiece'), yW = yB + 0.045, bf = b.torsoAt(yW)[3] + b.torsoAt(yW)[1], ring = (x, y, z) => smax(b.torso(x, y, z, 0.0078), A(y - yW) - 0.0125, 0.0025), ob = box([0, yW, bf + 0.007], [0.019, 0.0165, 0.0032], 0.003), ib = box([0, yW, bf + 0.0085], [0.0115, 0.0092, 0.006], 0.002), bk = (x, y, z) => smax(ob(x, y, z), -ib(x, y, z), 0.001), on = (x, y, z) => Math.min(ring(x, y, z), z > 0 ? bk(x, y, z) : FAR);
    P.push({ ...base, name: 'top_onepiece_belt', f: (x, y, z) => Math.min(base.f(x, y, z), on(x, y, z)), cover: base.f, shell: [(x, y, z) => (on(x, y, z) < 0.003 ? 0 : base.shell[0](x, y, z)), 0.0058], zone: (x, y, z) => [Math.min(base.zone(x, y, z)[0], z > 0 && bk(x, y, z) < 0.0012 ? -0.01 : FAR), z > 0 && bk(x, y, z) < 0.0012 ? FAR : Math.min(FAR, ring(x, y, z) - 0.0012)] });
  }
  return { parts: P, hp, hatO, yB, cut, cutX };
}

export function normals(V, idx, key) {
  const N = new Float64Array(V.length), m = new Map(), id = (i) => { if (!key) return i; const k = key([V[i * 3], V[i * 3 + 1], V[i * 3 + 2]]); if (!m.has(k)) m.set(k, i); return m.get(k); };
  const p = (i) => [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]];
  for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [p(idx[t]), p(idx[t + 1]), p(idx[t + 2])], n = cross(sub(b, a), sub(c, a)); for (let q = 0; q < 3; q++) { const i = id(idx[t + q]) * 3; N[i] += n[0]; N[i + 1] += n[1]; N[i + 2] += n[2]; } }
  const o = []; for (let i = 0; i < V.length / 3; i++) { const j = id(i) * 3; o.push(...norm([N[j], N[j + 1], N[j + 2]])); } return o;
}
// 薄い面に厚みを付ける
export function thicken(P, idx, uv, th) {
  const n = normals(P, idx), nv = P.length / 3, V = [...P], N = [...n], U = [...uv], I = [];
  for (let i = 0; i < nv; i++) { V[i * 3] += n[i * 3] * th * 0.5; V[i * 3 + 1] += n[i * 3 + 1] * th * 0.5; V[i * 3 + 2] += n[i * 3 + 2] * th * 0.5; }
  for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) { V.push(P[i * 3 + k] - n[i * 3 + k] * th * 0.5); N.push(-n[i * 3 + k]); } U.push(uv[i * 2], uv[i * 2 + 1]); }
  I.push(...idx); for (let t = 0; t < idx.length; t += 3) I.push(idx[t] + nv, idx[t + 2] + nv, idx[t + 1] + nv);
  const E = new Map(); for (let t = 0; t < idx.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const x = idx[t + a], y = idx[t + b]; if (E.has(y + '_' + x)) E.delete(y + '_' + x); else E.set(x + '_' + y, [x, y]); }
  for (const [a, b] of E.values()) I.push(b, a, a + nv, b, a + nv, b + nv);
  return { position: V, normal: N, uv: U, index: I };
}
