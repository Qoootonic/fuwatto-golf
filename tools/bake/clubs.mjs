// クラブヘッド。原点=シャフト軸と地面の交点, +X=飛球方向(フェース), +Y=上, +Z=トウ
import { ellipsoid, capsule, box, sphere, smin, smax, ss, len, clamp, mix } from './sdf.mjs';
export const LIE = { driver: 50, fuwa: 50, iron: 58, putter: 69 };
const A = Math.abs, FAR = 0.05;
export function clubParts() {
  const P = [], ax = (l) => [0, Math.sin((l * Math.PI) / 180), -Math.cos((l * Math.PI) / 180)], up = (l, d) => ax(l).map((v) => v * d);
  // ドライバー: 洋なし形のヘッド
  {
    const c = ellipsoid([-0.05, 0.024, 0.052], [0.072, 0.043, 0.067]), h = capsule(up(50, 0.012), up(50, 0.066), 0.0105, 0.0078), nk = capsule(up(50, 0.024), [-0.034, 0.03, 0.014], 0.0105, 0.017), sk = ellipsoid([-0.05, 0.034, 0.052], [0.071, 0.034, 0.0665]);
    const f = (x, y, z) => { let d = c(x, y, z); d = smax(d, sk(x, y, z) , 0.004); d = smax(d, len(x + 0.29, (y - 0.03) * 1.1, z - 0.052) - 0.296, 0.007); d = smax(d, -y + 0.0015, 0.008); return smin(d, smin(h(x, y, z), nk(x, y, z), 0.008), 0.014); };
    const face = (x, y, z) => Math.max(-(len(x + 0.29, (y - 0.03) * 1.1, z - 0.052) - 0.2935), len((y - 0.031) / 0.62, (z - 0.054)) - 0.041);
    P.push({ name: 'driver', f, bounds: { min: [-0.14, -0.01, -0.06], max: [0.03, 0.09, 0.14] }, res: 0.002, error: 0.00012, zone: (x, y, z) => [Math.min(face(x, y, z), 9), Math.min(A(y - 0.021 - (x + 0.05) * 0.03) - 0.0016, y > 0.045 ? Math.max(A(A(z - 0.053) - 0.02 - (x + 0.02) * 0.25) - 0.0017, -0.095 - x, x + 0.018) : FAR, A(face(x, y, z)) - 0.0008)] });
    P.push({ name: 'driver_grooves', f: (() => { const b = [-2, -1, 0, 1, 2].map((i) => box([0.0045, 0.031 + i * 0.0062, 0.054], [0.0016, 0.0007, 0.019 - A(i) * 0.002], 0.0003)); return (x, y, z) => { const q = x - (len((y - 0.03) * 1.1, z - 0.052) ** 2 * -1.72 + 0.0014); let d = 9; for (const g of b) d = Math.min(d, g(q + 0.0004, y, z)); return d; }; })(), bounds: { min: [-0.01, 0.01, 0.02], max: [0.012, 0.05, 0.09] }, res: 0.0007, error: 0.0001, mat: 'dark' });
  }
  // アイアン: キャビティバック
  {
    const lo = (31 * Math.PI) / 180, C = Math.cos(lo), S = Math.sin(lo);
    // フェース面座標: u=トウ方向(z), v=フェースに沿って上, w=面の奥行き(+=前)
    const top = (z) => mix(0.029, 0.056, ss(0.004, 0.074, z)), outl = (u, v) => { const t = v - top(u) * 1.0, s = -v + 0.001 + 0.0005 * 0, l = -u - 0.004, r = len(Math.max(0, u - 0.052), Math.max(0, A(v - 0.03) - 0.004) * 0.9) - 0.0265; return smax(smax(t, s, 0.012), smax(l, u > 0.052 ? r : u - 0.0785, 0.008), 0.01); };
    const h = capsule(up(58, 0.006), up(58, 0.07), 0.0078, 0.0072), h2 = capsule(up(58, 0.012), [0.001, 0.02, 0.014], 0.0075, 0.0055);
    const f = (x, y, z) => { const v = y * C - (x) * S, w = x * C + y * S, d2 = outl(z, v); const back = mix(0.0175, 0.0042, ss(0.002, 0.034, v)); let d = smax(d2, A(w + back / 2 - 0.002) - back / 2, 0.0028); const cav = smax(smax(outl(z, v) + 0.0075, 0.013 - v, 0.004), w + 0.0036, 0.001); d = smax(d, -cav, 0.0014); return smin(d, smin(h(x, y, z), h2(x, y, z), 0.01), 0.0055); };
    P.push({ name: 'iron', f, bounds: { min: [-0.05, -0.008, -0.05], max: [0.025, 0.08, 0.1] }, res: 0.0013, error: 0.0001, zone: (x, y, z) => { const v = y * C - x * S, w = x * C + y * S; const g = w > 0 && v > 0.008 && v < 0.042 && z > 0.018 && z < 0.056 ? A((((v - 0.01) / 0.0042) % 1 + 1) % 1 - 0.5) * 0.0042 - 0.00065 : FAR; const badge = w < -0.003 && w > -0.012 ? Math.max(outl(z, v) + 0.011, 0.017 - v) : FAR; return [badge, g]; } });
  }
  // パター: ツノ型マレット
  {
    const h = capsule(up(69, 0.02), up(69, 0.075), 0.0062, 0.0066), n = capsule([0, 0.012, 0.003], up(69, 0.03), 0.0055, 0.006);
    const fc = box([-0.008, 0.0135, 0.036], [0.0085, 0.0125, 0.052], 0.004);
    const f = (x, y, z) => { let d = fc(x, y, z); const c = Math.max(len((x + 0.014) / 1.05, z - 0.036) - 0.047, x + 0.012); const pl = smax(c, A(y - 0.0085) - 0.0075, 0.005); d = smin(d, pl, 0.004); const w = Math.max(len((x + 0.05) / 1.5, (A(z - 0.036) - 0.0215)) - 0.0115, 0.004 - y); d = smax(d, -w, 0.003); const rail = box([-0.036, 0.0165, 0.036], [0.026, 0.0045, 0.0065], 0.002); d = smin(d, rail(x, y, z), 0.003); return smin(d, smin(h(x, y, z), n(x, y, z), 0.008), 0.004); };
    P.push({ name: 'putter', f, bounds: { min: [-0.08, -0.004, -0.045], max: [0.006, 0.085, 0.1] }, res: 0.0014, error: 0.0001, zone: (x, y, z) => [y > 0.0185 && x < -0.0 ? Math.min(Math.max(A(z - 0.036) - 0.0014, -0.056 - x), FAR) : FAR, Math.max(x > -0.0015 ? 0 : 9, A(z - 0.036) - 0.024, A(y - 0.0135) - 0.0085)] });
  }
  // ふわふわドライバー: 雲のヘッド＋羽＋リボン＋星
  {
    const pf = [[-0.052, 0.036, 0.055, 0.045], [-0.03, 0.043, 0.026, 0.028], [-0.026, 0.05, 0.062, 0.031], [-0.034, 0.036, 0.096, 0.029], [-0.074, 0.047, 0.032, 0.031], [-0.07, 0.057, 0.068, 0.033], [-0.082, 0.038, 0.092, 0.029], [-0.102, 0.035, 0.05, 0.029], [-0.1, 0.031, 0.077, 0.026]].map(([x, y, z, r]) => sphere([x, y, z], r));
    const f = (x, y, z) => { let d = 9; for (const p of pf) d = smin(d, p(x, y, z), 0.009); d = smax(d, x + 0.014, 0.006); return smax(d, 0.003 - y, 0.012); };
    const bd = { min: [-0.16, -0.01, -0.03], max: [0.02, 0.12, 0.15] };
    P.push({ name: 'fuwa_puff', f, bounds: bd, res: 0.0035, error: 0.0004, zone: (x, y, z) => [y - 0.03, FAR] });
    // フェース: 金の縁どり＋真珠色の面
    const R = (y, z) => len((y - 0.038) / 0.78, z - 0.057);
    P.push({ name: 'fuwa_face', f: (x, y, z) => { const r = R(y, z), rim = len(r - 0.045, (x + 0.006) * 1.1) - 0.0052, pl = smax(r - 0.045, A(x + 0.0085 + r * r * 1.4) - 0.0085, 0.003), h = capsule(up(50, 0.02), up(50, 0.072), 0.0115, 0.0085), nk = capsule(up(50, 0.03), [-0.02, 0.03, 0.03], 0.0115, 0.013); return Math.min(smin(Math.min(rim, pl), nk(x, y, z), 0.004), h(x, y, z)); }, bounds: { min: [-0.05, -0.004, -0.06], max: [0.012, 0.09, 0.115] }, res: 0.0019, error: 0.00012, zone: (x, y, z) => { const r = R(y, z), a = Math.atan2(z - 0.057, (y - 0.038) / 0.78), s = ((a / (2 * Math.PI)) * 5 % 1 + 1.5) % 1 - 0.5, st = r * Math.cos((A(s) - 0.0) * 2 * Math.PI / 5 - 0) ; const q = Math.abs(s) * 2 * Math.PI / 5, star = r * (Math.cos(q) + Math.sin(q) * 1.376) * 0.66 - 0.0165; return [x > -0.02 ? r - 0.0405 : z < 0.02 ? 0.02 : -0.02, x > -0.012 ? star : FAR]; } });
    // 羽（3枚重ね）左右
    const wing = (sd) => { const o = [-0.062, 0.05, 0.057 + sd * 0.043]; const L = [[0.075, 0.95, 0.0125], [0.06, 0.52, 0.0115], [0.044, 0.1, 0.01]].map(([l, a, r]) => { const d = [-0.42 * Math.cos(a), Math.sin(a), sd * 0.9 * Math.cos(a)], m = Math.hypot(...d), u = d.map((v) => v / m), c = u.map((v, i) => o[i] + v * l * 0.5); return { u, c, l: l * 0.56, r }; }); const nrm = [0.9, 0.1, sd * 0.42]; const nl = Math.hypot(...nrm), n = nrm.map((v) => v / nl);
      return (x, y, z) => { let d = 9; L.forEach(({ u, c, l, r }, i) => { const p = [x - c[0], y - c[1], z - c[2]], a = p[0] * u[0] + p[1] * u[1] + p[2] * u[2], b = p[0] * n[0] + p[1] * n[1] + p[2] * n[2] - i * 0.0022, w = Math.sqrt(Math.max(0, p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - a * a - (b + i * 0.0022) ** 2)); const rr = r * (1 + 0.25 * a / l); const k0 = len(a / l, w / rr, b / 0.0046), k1 = len(a / l ** 2, w / rr ** 2, b / 0.0046 ** 2); d = smin(d, k1 < 1e-6 ? -0.004 : k0 * (k0 - 1) / k1, 0.0018); }); return d; }; };
    const w1 = wing(1), w2 = wing(-1);
    P.push({ name: 'fuwa_wing', f: (x, y, z) => Math.min(w1(x, y, z), w2(x, y, z)), bounds: { min: [-0.13, 0.02, -0.06], max: [0.0, 0.15, 0.18] }, res: 0.0016, error: 0.00015, zone: (x, y, z) => [0.03, FAR] });
    // リボン（ネック）
    const rb = up(50, 0.082), a50 = ax(50), side = [1, 0, 0], nn = [0, -a50[2] * -1, a50[1]];
    const loc = (x, y, z) => { const p = [x - rb[0], y - rb[1], z - rb[2]]; return [p[0], p[0] * a50[0] + p[1] * a50[1] + p[2] * a50[2], p[1] * a50[2] * -1 + p[2] * a50[1]]; };
    P.push({ name: 'fuwa_ribbon', f: (x, y, z) => { const [u, v, w] = loc(x, y, z), a = A(u); const W = w - 0.012; const lp = (() => { const q = clamp((a - 0.004) / 0.032, 0, 1), hgt = 0.006 + 0.0125 * Math.sin(q * 2.2), cz = 0.0055 * Math.sin(q * Math.PI); const o = Math.max(A(v - q * 0.004) - hgt, a - 0.036, 0.002 - a), s = A(A(W) - cz) - 0.0016; return smax(o, s, 0.002); })(); const tl = (() => { const q = clamp(-v / 0.036, 0, 1); return smax(Math.max(A(a - 0.006 - q * 0.013) - 0.0055 - q * 0.002, v, -v - 0.036 + A(a - 0.02) * 0.9), A(W + 0.002 * Math.sin(q * 5)) - 0.0014, 0.0015); })(); const kn = ellipsoid([0, 0, 0.0005], [0.0065, 0.0075, 0.006])(u, v, W); const bnd = Math.max(A(len(u, w) - 0.0095) - 0.0014, A(v) - 0.006); return Math.min(smin(lp * 0.8, kn, 0.002), tl * 0.85, bnd); }, bounds: { min: [-0.045, 0.02, -0.09], max: [0.045, 0.1, 0.0] }, res: 0.0013, error: 0.00012, zone: () => [FAR, FAR] });
  }
  return P;
}
