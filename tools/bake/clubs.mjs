// クラブヘッド。原点=シャフト軸と地面の交点, +X=飛球方向(フェース), +Y=上, +Z=トウ
import { ellipsoid, capsule, box, sphere, smin, smax, ss, len, clamp, mix } from './sdf.mjs';
import { specialParts } from './specials.mjs';
export const LIE = { driver: 50, fuwa: 50, iron: 58, putter: 69 };
const A = Math.abs, FAR = 0.05;
export function clubParts() {
  const P = [], ax = (l) => [0, Math.sin((l * Math.PI) / 180), -Math.cos((l * Math.PI) / 180)], up = (l, d) => ax(l).map((v) => v * d);
  // どのクラブも、ネックはヘッドの根元（ヒール）から続けて立ち上げ、その先にソケットとシャフトが入る
  // ドライバー: 洋なし形のヘッド。フェースとネックは一体の金属、上と後ろは塗装
  {
    const c = ellipsoid([-0.05, 0.026, 0.047], [0.072, 0.042, 0.071]), heel = ellipsoid([-0.022, 0.026, 0.004], [0.034, 0.028, 0.032]), sk = ellipsoid([-0.05, 0.034, 0.044], [0.074, 0.034, 0.078]);
    const h = capsule(up(50, 0.026), up(50, 0.08), 0.0118, 0.0078), top = (x, y, z) => y * ax(50)[1] + z * ax(50)[2] - 0.08;
    const bulge = (x, y, z) => len(x + 0.284, (y - 0.03) * 1.1, z - 0.045) - 0.296;
    const f = (x, y, z) => { let d = smin(c(x, y, z), heel(x, y, z), 0.03); d = smax(d, sk(x, y, z), 0.006); d = smax(d, bulge(x, y, z), 0.007); d = smax(d, -y + 0.0015, 0.008); return smax(smin(d, h(x, y, z), 0.03), top(x, y, z), 0.0012); };
    const cup = (x, y, z) => Math.min(-(x + 0.013 + 0.5 * Math.max(0, z - 0.09)), h(x, y, z) - 0.0035 - 0.012 * ss(0.05, 0.036, y));
    P.push({ name: 'driver', f, bounds: { min: [-0.14, -0.01, -0.075], max: [0.035, 0.09, 0.14] }, res: 0.0018, error: 0.0001, zone: (x, y, z) => [cup(x, y, z), Math.min(A(cup(x, y, z) + 0.0011) - 0.0007, y > 0.045 && cup(x, y, z) > 0.004 ? Math.max(A(A(z - 0.047) - 0.02 - (x + 0.02) * 0.25) - 0.0015, -0.1 - x, x + 0.03) : FAR)] });
    P.push({ name: 'driver_grooves', f: (() => { const b = [-2, -1, 0, 1, 2].flatMap((i) => [-1, 1].map((s) => box([0, 0.031 + i * 0.0062, 0.045 + s * (0.0235 - A(i) * 0.0015)], [0.0009, 0.00055, 0.0125 - A(i) * 0.0015], 0.0003))); return (x, y, z) => { const q = bulge(x, y, z); let d = 9; for (const g of b) d = Math.min(d, g(q + 0.0004, y, z)); return d; }; })(), bounds: { min: [-0.012, 0.01, -0.01], max: [0.018, 0.05, 0.1] }, res: 0.0007, error: 0.0001, mat: 'dark' });
  }
  // アイアン: キャビティバック
  {
    const lo = (31 * Math.PI) / 180, C = Math.cos(lo), S = Math.sin(lo);
    // フェース面座標: u=トウ方向(z), v=フェースに沿って上, w=面の奥行き(+=前)
    const top = (z) => mix(0.0265, 0.057, ss(-0.012, 0.076, z)), outl = (u, v) => { const t = v - top(u), s = -v + 0.001 + 0.004 * ss(0.012, -0.02, u), l = -u - 0.013, r = len(Math.max(0, u - 0.052), Math.max(0, A(v - 0.03) - 0.004) * 0.9) - 0.0265; return smax(smax(t, s, 0.012), smax(l, u > 0.052 ? r : u - 0.0785, 0.008), 0.012); };
    const h = capsule(up(58, 0.014), up(58, 0.078), 0.0092, 0.0074), end = (y, z) => y * ax(58)[1] + z * ax(58)[2] - 0.078;
    const f = (x, y, z) => { const v = y * C - x * S, w = x * C + y * S, d2 = outl(z, v); const back = mix(0.0175, 0.0042, ss(0.002, 0.034, v)); let d = smax(d2, A(w + back / 2 - 0.002) - back / 2, 0.0028); const cav = smax(smax(smax(outl(z, v) + 0.0075, 0.013 - v, 0.004), 0.012 - z, 0.004), w + 0.0036, 0.001); d = smax(d, -cav, 0.0014); return smax(smin(d, h(x, y, z), 0.019), end(y, z), 0.0012); };
    const bd = { min: [-0.05, -0.008, -0.062], max: [0.025, 0.09, 0.1] };
    P.push({ name: 'iron', f, bounds: bd, res: 0.0013, error: 0.0001, zone: (x, y, z) => { const v = y * C - x * S, w = x * C + y * S; return [w < -0.003 && w > -0.012 && z > 0.01 ? Math.max(outl(z, v) + 0.011, 0.017 - v) : FAR, FAR]; } });
    // 打つ面だけ、つや消しの削り目
    P.push({ name: 'iron_field', f: (x, y, z) => { const v = y * C - x * S, w = x * C + y * S; return smax(Math.max(outl(z, v) + 0.0028, 0.016 - z, z - 0.056), A(w - 0.0004) - 0.0021, 0.0002); }, bounds: bd, res: 0.0011, error: 0.00006, zone: (x, y, z) => { const v = y * C - x * S; return [FAR, v > 0.006 && v < 0.046 ? Math.max(A((((v - 0.006) / 0.0042) % 1 + 1) % 1 - 0.5) * 0.0042 - 0.0005, 0.0195 - z, z - 0.0525) : FAR]; } });
  }
  // パター: ブレード型。角ばったネックが段違いに立ち上がり、丸い口金へシャフトが入る
  {
    const a = ax(69), nn = [0, -a[2], a[1]], axs = [[1, 0, 0], a, nn], at = (d, x = 0, n = 0) => [x, a[1] * d + nn[1] * n, a[2] * d + nn[2] * n];
    const blade = box([-0.0075, 0.0145, 0.041], [0.0055, 0.0125, 0.056], 0.0025), flange = box([-0.0215, 0.0062, 0.041], [0.0145, 0.0044, 0.0525], 0.003);
    const bump = [-1, 1].map((s) => box([-0.022, 0.0105, 0.041 + s * 0.043], [0.0135, 0.0085, 0.0095], 0.004));
    const post = box(at(0.047, -0.0055), [0.0055, 0.0215, 0.0056], 0.0012, axs), foot = box([-0.0072, 0.0285, 0.003], [0.0048, 0.0035, 0.0165], 0.0015), jog = box(at(0.0655, -0.0025), [0.0085, 0.0055, 0.0062], 0.0016, axs);
    const col = (x, y, z) => { const d = y * a[1] + z * a[2], n = y * nn[1] + z * nn[2]; return smax(len(x, n) - 0.0078, A(d - 0.078) - 0.011, 0.0012); };
    const toe = (y, z) => len(Math.max(0, z - 0.078), Math.max(0, y - 0.008)) - 0.0195; // トウの上角を丸める
    const f = (x, y, z) => { let d = smax(blade(x, y, z), z > 0.078 && y > 0.008 ? toe(y, z) : -1, 0.002); d = smin(d, flange(x, y, z), 0.003); for (const b of bump) d = smin(d, b(x, y, z), 0.003); d = smax(d, 0.0015 - y + (z < 0.0 ? -z * 0.12 : z > 0.08 ? (z - 0.08) * 0.2 : 0), 0.002); d = smin(d, foot(x, y, z), 0.004); d = smin(d, smin(post(x, y, z), jog(x, y, z), 0.004), 0.004); return smin(d, col(x, y, z), 0.0025); };
    P.push({ name: 'putter', f, bounds: { min: [-0.045, -0.004, -0.05], max: [0.012, 0.095, 0.105] }, res: 0.0012, error: 0.00006, zone: (x, y, z) => [y > 0.007 && y < 0.013 && x < -0.0145 ? Math.max(A(z - 0.041) - 0.0011, -0.034 - x) : FAR, y > 0.007 && y < 0.013 && x < -0.0145 ? Math.max(A(A(z - 0.041) - 0.0105) - 0.0022, A(x + 0.024) - 0.0022) : FAR] });
    // 打つ面の細かい削り目
    P.push({ name: 'putter_field', f: (x, y, z) => Math.max(A(x + 0.0037) - 0.002, A(y - 0.0145) - 0.0095, A(z - 0.041) - 0.033), bounds: { min: [-0.004, 0.0, 0.0], max: [0.001, 0.03, 0.085] }, res: 0.0009, error: 0.00005, zone: (x, y) => [FAR, A((((y - 0.005) / 0.0022) % 1 + 1) % 1 - 0.5) * 0.0022 - 0.00022] });
  }
  // ふわふわドライバー: 雲のヘッド＋羽＋リボン＋星（SZ だけネック側へ寄せて、縁からそのままネックが立ち上がる）
  {
    const SZ = 0.021, sh = (f) => (x, y, z) => f(x, y, z + SZ), sb = (b) => ({ min: [b.min[0], b.min[1], b.min[2] - SZ], max: [b.max[0], b.max[1], b.max[2] - SZ] });
    const pf = [[-0.052, 0.036, 0.055, 0.045], [-0.03, 0.043, 0.026, 0.028], [-0.026, 0.05, 0.062, 0.031], [-0.034, 0.036, 0.096, 0.029], [-0.074, 0.047, 0.032, 0.031], [-0.07, 0.057, 0.068, 0.033], [-0.082, 0.038, 0.092, 0.029], [-0.102, 0.035, 0.05, 0.029], [-0.1, 0.031, 0.077, 0.026]].map(([x, y, z, r]) => sphere([x, y, z], r));
    const f = (x, y, z) => { let d = 9; for (const p of pf) d = smin(d, p(x, y, z), 0.009); d = smax(d, x + 0.014, 0.006); return smax(d, 0.003 - y, 0.012); };
    const bd = { min: [-0.16, -0.01, -0.03], max: [0.02, 0.12, 0.15] };
    P.push({ name: 'fuwa_puff', f: sh(f), bounds: sb(bd), res: 0.0035, error: 0.0004, zone: (x, y) => [y - 0.03, FAR] });
    // フェース: 金の縁どり＋真珠色の面
    const R = (y, z) => len((y - 0.038) / 0.78, z - 0.057);
    const hs = capsule(up(50, 0.03), up(50, 0.08), 0.0125, 0.0082), nk = capsule(up(50, 0.032), [-0.008, 0.034, 0.0], 0.0125, 0.0105);
    const face = (x, y, z) => { const r = R(y, z), rim = len(r - 0.045, (x + 0.006) * 1.1) - 0.0052, pl = smax(r - 0.045, A(x + 0.0085 + r * r * 1.4) - 0.0085, 0.003); return Math.min(rim, pl); };
    P.push({ name: 'fuwa_face', f: (x, y, z) => { const n = smin(hs(x, y, z), nk(x, y, z), 0.012), inner = R(y, z + SZ) - 0.0415; return smax(smin(face(x, y, z + SZ), smax(n, -inner, 0.002), 0.012), y * ax(50)[1] + z * ax(50)[2] - 0.08, 0.0012); }, bounds: { min: [-0.05, -0.004, -0.075], max: [0.016, 0.09, 0.095] }, res: 0.0017, error: 0.0001, zone: (x, y, z0) => { const z = z0 + SZ, r = R(y, z), a = Math.atan2(z - 0.057, (y - 0.038) / 0.78), s = ((a / (2 * Math.PI)) * 5 % 1 + 1.5) % 1 - 0.5, q = Math.abs(s) * 2 * Math.PI / 5, star = r * (Math.cos(q) + Math.sin(q) * 1.376) * 0.66 - 0.0165; return [x > -0.02 ? r - 0.0405 : 0.02, x > -0.012 ? star : FAR]; } });
    // 羽（3枚重ね）左右
    const wing = (sd) => { const o = [-0.062, 0.05, 0.057 + sd * 0.043]; const L = [[0.075, 0.95, 0.0125], [0.06, 0.52, 0.0115], [0.044, 0.1, 0.01]].map(([l, a, r]) => { const d = [-0.42 * Math.cos(a), Math.sin(a), sd * 0.9 * Math.cos(a)], m = Math.hypot(...d), u = d.map((v) => v / m), c = u.map((v, i) => o[i] + v * l * 0.5); return { u, c, l: l * 0.56, r }; }); const nrm = [0.9, 0.1, sd * 0.42]; const nl = Math.hypot(...nrm), n = nrm.map((v) => v / nl);
      return (x, y, z) => { let d = 9; L.forEach(({ u, c, l, r }, i) => { const p = [x - c[0], y - c[1], z - c[2]], a = p[0] * u[0] + p[1] * u[1] + p[2] * u[2], b = p[0] * n[0] + p[1] * n[1] + p[2] * n[2] - i * 0.0022, w = Math.sqrt(Math.max(0, p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - a * a - (b + i * 0.0022) ** 2)); const rr = r * (1 + 0.25 * a / l); const k0 = len(a / l, w / rr, b / 0.0046), k1 = len(a / l ** 2, w / rr ** 2, b / 0.0046 ** 2); d = smin(d, k1 < 1e-6 ? -0.004 : k0 * (k0 - 1) / k1, 0.0018); }); return d; }; };
    const w1 = wing(1), w2 = wing(-1);
    P.push({ name: 'fuwa_wing', f: sh((x, y, z) => Math.min(w1(x, y, z), w2(x, y, z))), bounds: sb({ min: [-0.13, 0.02, -0.06], max: [0.0, 0.15, 0.18] }), res: 0.0016, error: 0.00015, zone: (x, y, z) => [0.03, FAR] });
    // リボン（ネック）
    const rb = up(50, 0.088), a50 = ax(50), side = [1, 0, 0], nn = [0, -a50[2] * -1, a50[1]];
    const loc = (x, y, z) => { const p = [x - rb[0], y - rb[1], z - rb[2]]; return [p[0], p[0] * a50[0] + p[1] * a50[1] + p[2] * a50[2], p[1] * a50[2] * -1 + p[2] * a50[1]]; };
    P.push({ name: 'fuwa_ribbon', f: (x, y, z) => { const [u, v, w] = loc(x, y, z), a = A(u); const W = w - 0.012; const lp = (() => { const q = clamp((a - 0.004) / 0.032, 0, 1), hgt = 0.006 + 0.0125 * Math.sin(q * 2.2), cz = 0.0055 * Math.sin(q * Math.PI); const o = Math.max(A(v - q * 0.004) - hgt, a - 0.036, 0.002 - a), s = A(A(W) - cz) - 0.0016; return smax(o, s, 0.002); })(); const tl = (() => { const q = clamp(-v / 0.036, 0, 1); return smax(Math.max(A(a - 0.006 - q * 0.013) - 0.0055 - q * 0.002, v, -v - 0.036 + A(a - 0.02) * 0.9), A(W + 0.002 * Math.sin(q * 5)) - 0.0014, 0.0015); })(); const kn = ellipsoid([0, 0, 0.0005], [0.0065, 0.0075, 0.006])(u, v, W); const bnd = Math.max(A(len(u, w) - 0.0095) - 0.0014, A(v) - 0.006); return Math.min(smin(lp * 0.8, kn, 0.002), tl * 0.85, bnd); }, bounds: { min: [-0.045, 0.02, -0.09], max: [0.045, 0.1, 0.0] }, res: 0.0013, error: 0.00012, zone: () => [FAR, FAR] });
  }
  return [...P, ...specialParts()];
}
