// 名前つきの特別なクラブのヘッド。座標は clubs.mjs と同じ（原点=シャフト軸と地面の交点, +X=打つ方向, +Y=上, +Z=トウ）
// どれも、打つ面とネックは普通のクラブと同じ位置に置く。握り・振り・ボールの位置がそのまま使える
import { ellipsoid, capsule, box, sphere, smin, smax, ss, len, mix, pchip, norm, cross, dot } from './sdf.mjs';
const A = Math.abs, FAR = 0.05, D = Math.PI / 180;
const ax = (l) => [0, Math.sin(l * D), -Math.cos(l * D)], up = (l, d) => ax(l).map((v) => v * d);
// 向きを持つ楕円体（d: 長い方向, n: 平たい方向, r: [長さ, 幅, 厚み] の半分）
const leaf = (c, d, n, r) => { const u = norm(d), s = norm(cross(n, u)), t = cross(u, s), e = ellipsoid([0, 0, 0], r); return (x, y, z) => { const p = [x - c[0], y - c[1], z - c[2]]; return e(dot(p, u), dot(p, s), dot(p, t)); }; };
const any = (L, k = 0) => (x, y, z) => { let d = 9; for (const f of L) d = k ? smin(d, f(x, y, z), k) : Math.min(d, f(x, y, z)); return d; };
// 表面に貼りつく模様（少しだけ盛り上がる）
const decal = (body, shape, h = 0.0005) => (x, y, z) => smax(body(x, y, z) - h, shape(x, y, z), 0.0004);
const bd = (min, max) => ({ min, max });

export function specialParts() {
  const P = [];
  // ウッド用: 丸みのある打つ面と、そこから立ち上がるネック（金属ひとつづき）
  const bulge = (x, y, z) => len(x + 0.284, (y - 0.03) * 1.1, z - 0.045) - 0.296;
  const woodNeck = capsule(up(50, 0.026), up(50, 0.08), 0.0118, 0.0078), woodTop = (y, z) => y * ax(50)[1] + z * ax(50)[2] - 0.08;
  const woodFace = (name, cy, cz, ry, rz) => {
    const R = (y, z) => (len((y - cy) / ry, (z - cz) / rz) - 1) * Math.min(ry, rz), link = capsule(up(50, 0.03), [-0.006, cy - 0.004, cz - rz * 0.72], 0.0122, 0.012);
    const f = (x, y, z) => { const q = bulge(x, y, z); let d = smax(smax(R(y, z), q, 0.004), -q - 0.0105, 0.002); d = smin(d, smin(woodNeck(x, y, z), link(x, y, z), 0.01), 0.014); d = smax(d, q, 0.002); return smax(smax(d, 0.0015 - y, 0.004), woodTop(y, z), 0.0012); };
    P.push({ name, f, bounds: bd([-0.045, -0.004, -0.075], [0.02, 0.1, 0.11]), res: 0.0016, error: 0.0001, zone: (x, y, z) => { const r = R(y, z), i = Math.round((y - cy) / 0.0062), g = A(i) <= 2 ? Math.max(A(y - cy - i * 0.0062) - 0.0006, A(A(z - cz) - 0.0195) - 0.0115, -0.002 - x) : FAR; return [x > -0.004 ? A(r + 0.0045) - 0.0012 : FAR, g]; } });
  };

  // ── くじらドライバー ── 前へ泳ぐくじら。口もとが打つ面、うしろに尾びれ、頭から水しぶき
  {
    const cz = 0.047; woodFace('kujira_face', 0.036, cz, 0.031, 0.041);
    const main = ellipsoid([-0.044, 0.041, cz], [0.069, 0.041, 0.053]), tail = [capsule([-0.075, 0.041, cz], [-0.115, 0.05, cz], 0.03, 0.0165), capsule([-0.115, 0.05, cz], [-0.14, 0.069, cz], 0.0165, 0.0075)];
    const fluke = [-1, 1].map((s) => leaf([-0.152, 0.082, cz + s * 0.021], [-0.45, 0.35, s], [0.62, 1, 0], [0.027, 0.0125, 0.0045]));
    const fin = [-1, 1].map((s) => leaf([-0.052, 0.021, cz + s * 0.057], [-0.62, -0.3, s * 0.8], [0.1, 1, s * 0.35], [0.024, 0.0115, 0.0045]));
    const trunk = (x, y, z) => smin(smin(main(x, y, z), tail[0](x, y, z), 0.03), tail[1](x, y, z), 0.012);
    const f = (x, y, z) => { let d = trunk(x, y, z); for (const q of fluke) d = smin(d, q(x, y, z), 0.008); for (const q of fin) d = smin(d, q(x, y, z), 0.006); d = smax(d, bulge(x, y, z) + 0.006, 0.003); return smax(d, 0.0025 - y, 0.01); };
    const belly = (x, y, z) => Math.max(y - 0.029 - 0.5 * Math.max(0, -x - 0.075) + 5 * (z - cz) ** 2, -0.118 - x);
    P.push({ name: 'kujira_body', f, bounds: bd([-0.19, -0.004, -0.04], [0.015, 0.115, 0.135]), res: 0.0021, error: 0.00014, zone: (x, y, z) => { const b = belly(x, y, z), w = z - cz, i = Math.round(w / 0.0085); return [b, Math.max(A(w - i * 0.0085) - 0.0007, b + 0.0035, -0.085 - x)]; } });
    const eyes = [-1, 1].map((s) => [-0.034, 0.0445, cz + s * 0.0505]);
    P.push({ name: 'kujira_eye', f: any(eyes.map((c) => ellipsoid(c, [0.0068, 0.0078, 0.004]))), bounds: bd([-0.045, 0.033, -0.012], [-0.024, 0.056, 0.106]), res: 0.0009, error: 0.00006, zone: (x, y, z) => [any(eyes.map((c) => sphere([c[0] + 0.0018, c[1] + 0.0032, c[2] + Math.sign(c[2] - cz) * 0.003], 0.0026)))(x, y, z), FAR] });
    P.push({ name: 'kujira_cheek', f: decal(f, any([-1, 1].map((s) => ellipsoid([-0.021, 0.0325, cz + s * 0.047], [0.0062, 0.0042, 0.012])))), bounds: bd([-0.03, 0.026, -0.02], [-0.012, 0.04, 0.115]), res: 0.0008, error: 0.00006 });
    // 水しぶき: 左右に分かれて丸くなる
    const jet = [-1, 1].flatMap((s) => [capsule([-0.05, 0.08, cz], [-0.05, 0.096, cz + s * 0.004], 0.0036, 0.0034), capsule([-0.05, 0.096, cz + s * 0.004], [-0.05, 0.106, cz + s * 0.013], 0.0034, 0.0036), capsule([-0.05, 0.106, cz + s * 0.013], [-0.05, 0.1035, cz + s * 0.0225], 0.0036, 0.0042), sphere([-0.05, 0.0965, cz + s * 0.0255], 0.0048)]);
    P.push({ name: 'kujira_jet', f: any(jet, 0.004), bounds: bd([-0.058, 0.074, 0.012], [-0.042, 0.114, 0.082]), res: 0.0011, error: 0.0001 });
  }

  // ── ロケットウッド ── 寝かせたロケット。先が打つ面、背中に丸い窓、うしろに羽根と炎
  {
    const cy = 0.0365, cz = 0.047; woodFace('rocket_face', cy, cz, 0.031, 0.033);
    const pr = pchip([-0.128, -0.12, -0.1, -0.07, -0.035, 0.0, 0.02], [0.019, 0.02, 0.0255, 0.033, 0.0365, 0.034, 0.03]), rad = (y, z) => len(y - cy, z - cz);
    const hull = (x, y, z) => smax(smax((rad(y, z) - pr(x)) * 0.96, bulge(x, y, z) + 0.006, 0.0025), -0.106 - x, 0.002);
    const fins = [[1, 0], [0.12, 1], [0.12, -1]].map(([a, b]) => { const l = len(a, b), n = [a / l, b / l]; return (x, y, z) => { const p = y - cy, q = z - cz, r = p * n[0] + q * n[1], t = -p * n[1] + q * n[0]; return smax(smax(smax(A(t) - 0.0034 + 0.02 * Math.max(0, r - 0.03), (x + 0.056 + (r - 0.03) * 1.25) * 0.62, 0.003), Math.max(-0.137 - x + (0.055 - r) * 0.35, 0.012 - r) * 0.95, 0.003), r - 0.061, 0.007); }; });
    const fin = any(fins), f = (x, y, z) => smax(smin(hull(x, y, z), fin(x, y, z), 0.005), 0.0015 - y, 0.004);
    P.push({ name: 'rocket_body', f, bounds: bd([-0.15, -0.004, -0.03], [0.015, 0.108, 0.12]), res: 0.0019, error: 0.00012, zone: (x, y, z) => [Math.min(-0.022 - x, Math.max(fin(x, y, z) - 0.0012, 0.0008 - hull(x, y, z))), Math.min(A(x + 0.0235) - 0.0014, A(x + 0.0935) - 0.0014) + (rad(y, z) > pr(x) + 0.0015 ? 0.05 : 0)] });
    // 窓（金の枠と青いガラス）
    const wy = cy + 0.0355, wx = -0.052, tor = (x, y, z) => len(len(x - wx, z - cz) - 0.0125, y - wy + 0.0012) - 0.0029;
    P.push({ name: 'rocket_ring', f: tor, bounds: bd([-0.071, 0.064, 0.028], [-0.034, 0.078, 0.066]), res: 0.0009, error: 0.00006 });
    P.push({ name: 'rocket_window', f: ellipsoid([wx, wy - 0.002, cz], [0.0125, 0.0055, 0.0125]), bounds: bd([-0.068, 0.06, 0.03], [-0.036, 0.078, 0.064]), res: 0.001, error: 0.00006, zone: (x, y, z) => [Math.min(capsule([wx - 0.0052, wy + 0.002, cz + 0.0058], [wx + 0.0012, wy + 0.002, cz + 0.0078], 0.0017)(x, wy + 0.002, z), sphere([wx + 0.0055, wy + 0.002, cz + 0.0066], 0.0013)(x, wy + 0.002, z)), FAR] });
    // 噴き出し口と炎
    P.push({ name: 'rocket_nozzle', f: (x, y, z) => { const r = rad(y, z), R = 0.0165 + 0.22 * Math.max(0, -0.108 - x); return smax(smax(A(r - R + 0.0015) - 0.0026, -0.123 - x, 0.0015), x + 0.103, 0.001); }, bounds: bd([-0.127, 0.012, 0.022], [-0.1, 0.062, 0.073]), res: 0.0011, error: 0.00008 });
    const flame = (x, y, z) => { const t = (-0.112 - x) / 0.048, a = Math.atan2(y - cy, z - cz); return (rad(y, z) - 0.0158 * Math.sqrt(Math.max(0, 1 - Math.max(0, t))) * (1 + 0.1 * Math.sin(a * 5) * ss(0.1, 0.7, t))) * 0.75; };
    P.push({ name: 'rocket_flame', f: (x, y, z) => smax(flame(x, y, z), x + 0.112, 0.002), bounds: bd([-0.164, 0.014, 0.025], [-0.108, 0.059, 0.07]), res: 0.0012, error: 0.0001, zone: (x, y, z) => [Math.max(-0.139 - x + 0.004 * Math.sin(Math.atan2(y - cy, z - cz) * 5), -FAR), FAR] });
  }

  // アイアン用: 面の座標（u=トウ方向, v=面に沿って上, w=奥行き。+が前）
  const plane = (deg) => { const C = Math.cos(deg * D), S = Math.sin(deg * D); return { uv: (x, y, z) => [z, y * C - x * S, x * C + y * S], at: ([u, v, w]) => [w * C - v * S, v * C + w * S, u], in: (f) => (x, y, z) => f(z, y * C - x * S, x * C + y * S) }; };
  const ironNeck = capsule(up(58, 0.014), up(58, 0.078), 0.0092, 0.0074), ironTop = (y, z) => y * ax(58)[1] + z * ax(58)[2] - 0.078;
  // 打つ面: 輪郭 o(u,v) の内側に、溝の入った板をのせる
  const ironFace = (name, pl, o, res = 0.0011, extra) => P.push({ name, f: pl.in((u, v, w) => smax(o(u, v), A(w - 0.0004) - 0.0019, 0.0003)), bounds: bd([-0.06, -0.002, -0.03], [0.02, 0.085, 0.11]), res, error: 0.00006, zone: pl.in((u, v) => { const i = Math.round((v - 0.01) / 0.0046); return [extra ? extra(u, v) : FAR, i >= 0 && v < 0.05 ? Math.max(A(v - 0.01 - i * 0.0046) - 0.0005, o(u, v) + 0.005) : FAR]; }) });

  // ── にくきゅうアイアン ── ねこの手。うら側にぷっくりした肉球、首に鈴
  {
    const pl = plane(31), toes = [[0.0075, 0.0455, 0.0125], [0.0265, 0.0605, 0.0138], [0.0495, 0.0615, 0.0138], [0.0695, 0.0485, 0.0128]];
    const palm = ellipsoid([0.0375, 0.0275, -0.0065], [0.0395, 0.0295, 0.0165]), tq = toes.map(([u, v, r]) => sphere([u, v, -0.0065], r));
    const paw = pl.in((u, v, w) => { let d = palm(u, v, w); for (const t of tq) d = smin(d, t(u, v, w), 0.0055); return smax(d, w - 0.0004, 0.004); });
    const f = (x, y, z) => smax(smax(smin(paw(x, y, z), ironNeck(x, y, z), 0.02), 0.001 - y, 0.004), ironTop(y, z), 0.0012);
    P.push({ name: 'neko_paw', f, bounds: bd([-0.075, -0.003, -0.062], [0.02, 0.095, 0.1]), res: 0.0015, error: 0.0001, zone: pl.in((u, v) => [v + 0.25 * u - 0.021 + 0.003 * Math.sin(u * 130), FAR]) });
    const o2 = (u, v) => (len((u - 0.0385) / 0.0315, (v - 0.0285) / 0.0225) - 1) * 0.0225; ironFace('neko_face', pl, o2);
    const pads = [ellipsoid([0.0375, 0.0235, -0.0205], [0.0125, 0.0085, 0.0052]), ellipsoid([0.0275, 0.019, -0.0195], [0.0075, 0.0068, 0.005]), ellipsoid([0.0475, 0.019, -0.0195], [0.0075, 0.0068, 0.005])], beans = toes.map(([u, v, r]) => ellipsoid([mix(u, 0.038, 0.06), v + 0.0005, -0.0065 - r * 0.86], [0.0056, 0.0068, 0.0042]));
    P.push({ name: 'neko_pad', f: pl.in((u, v, w) => { let d = 9; for (const q of pads) d = smin(d, q(u, v, w), 0.005); for (const q of beans) d = Math.min(d, q(u, v, w)); return d; }), bounds: bd([-0.075, -0.003, -0.005], [0.0, 0.065, 0.085]), res: 0.0011, error: 0.00008 });
    // 首輪と鈴
    const a = ax(58), n = [0, -a[2], a[1]], O = up(58, 0.058), loc = (x, y, z) => { const p = [x, y - O[1], z - O[2]]; return [p[0], dot(p, a), dot(p, n)]; };
    P.push({ name: 'neko_collar', f: (x, y, z) => { const [p, q, r] = loc(x, y, z); return smax(len(p, r) - 0.0108, A(q) - 0.0032, 0.0016); }, bounds: bd([-0.014, 0.034, -0.05], [0.014, 0.066, -0.012]), res: 0.001, error: 0.00007 });
    P.push({ name: 'neko_bell', f: (x, y, z) => { const [p, q, r] = loc(x, y, z), c = [p + 0.0155, q + 0.0035, r]; const b = len(...c) - 0.0072, band = smax(len(c[0], c[2]) - 0.0079, A(c[1]) - 0.0009, 0.0006); return smax(Math.min(b, band), -Math.max(A(c[2]) - 0.0009, c[1] + 0.0008), 0.0005); }, bounds: bd([-0.026, 0.034, -0.045], [-0.004, 0.062, -0.014]), res: 0.0008, error: 0.00006 });
  }

  // ── いちごウェッジ ── シャフトが茎、ヘッドが実。打つ面は切り口
  {
    const pl = plane(42), vc = 0.0315, pr = pchip([-0.016, -0.011, -0.002, 0.012, 0.028, 0.05, 0.068, 0.08, 0.088], [0.001, 0.014, 0.024, 0.0305, 0.0318, 0.0275, 0.0208, 0.0145, 0.001]), DEP = 0.64;
    const berry = (u, v, w) => smax((len(v - vc, w / DEP) - pr(u)) * 0.66, Math.max(-0.015 - u, u - 0.0865), 0.003), seeds = [];
    [[0.004, 3, 0.5], [0.0155, 4, 0], [0.027, 4, 0.5], [0.0385, 4, 0], [0.05, 3, 0.5], [0.061, 3, 0], [0.071, 2, 0.5]].forEach(([u, k, o]) => { for (let i = -k; i <= k; i++) { const t = ((i + o) / (k + 0.3)) * 1.42; if (A(t) > 1.42) continue; const r = pr(u); seeds.push([u, vc + r * Math.sin(t), -DEP * r * Math.cos(t)]); } });
    const S0 = seeds.map((c) => ellipsoid(c, [0.0024, 0.0015, 0.0015])), pit = seeds.map((c) => sphere([c[0], c[1], c[2] - 0.0012], 0.0032));
    P.push({ name: 'ichigo_berry', f: (x, y, z) => { const [u, v, w] = pl.uv(x, y, z); let d = smax(berry(u, v, w), w - 0.0004, 0.0025); if (d < 0.006) for (const p of pit) d = smax(d, -p(u, v, w), 0.0014); return smax(d, 0.001 - y, 0.003); }, bounds: bd([-0.075, -0.003, -0.02], [0.02, 0.08, 0.095]), res: 0.0013, error: 0.00009 });
    P.push({ name: 'ichigo_seed', f: (x, y, z) => { const [u, v, w] = pl.uv(x, y, z); let d = 9; for (const s of S0) d = Math.min(d, s(u, v, w)); return Math.max(d, 0.0012 - y); }, bounds: bd([-0.075, -0.002, -0.004], [0.004, 0.066, 0.082]), res: 0.0008, error: 0.00008 });
    const o2 = (u, v) => (A(v - vc) - pr(u) + 0.0032) * 0.8 + 0.6 * Math.max(0, 0.002 - u); ironFace('ichigo_face', pl, o2, 0.001, (u, v) => { const t = (u - 0.036) / 0.026; return (len(t * 0.0095, v - vc) - 0.0085 + 0.0035 * t) * 0.9; });
    // へた: 星形に開いた葉と、茎になるネック
    const L = [[-90, 0.021], [-52, 0.026], [-14, 0.027], [24, 0.026], [62, 0.027], [98, 0.026]].map(([t, l]) => { const r = [Math.sin(t * D), -Math.cos(t * D) * DEP], d = norm([0.62, r[0], r[1]]), c = [-0.0095 + d[0] * l * 0.55, vc + 0.001 + d[1] * l * 0.86, -0.0035 + d[2] * l * 0.95]; return leaf(c, d, [-0.8, r[0] * 0.7, r[1] * 0.7], [l * 0.62, 0.0078, 0.0021]); });
    const cap = pl.in((u, v, w) => { let d = ellipsoid([-0.011, vc, -0.004], [0.0065, 0.0125, 0.0085])(u, v, w); for (const q of L) d = smin(d, q(u, v, w), 0.0035); return d; });
    P.push({ name: 'ichigo_leaf', f: (x, y, z) => smax(smax(smin(cap(x, y, z), capsule(up(58, 0.024), up(58, 0.078), 0.0098, 0.0074)(x, y, z), 0.012), 0.0012 - y, 0.002), ironTop(y, z), 0.0012), bounds: bd([-0.075, -0.002, -0.062], [0.02, 0.092, 0.035]), res: 0.0012, error: 0.00009 });
  }

  // ── かめさんサンド ── うら側がこうら。トウに顔、まわりに手足
  {
    const pl = plane(36), uc = 0.034, vc = 0.0315, el = (u, v) => len((u - uc) / 0.0405, (v - vc) / 0.0305);
    const hex = (u, v) => { const s = 0.0155, a = A(u), b = A(v), h = (p, q) => Math.max(A(p), A(p) * 0.5 + A(q) * 0.8660254), r = [s, s * 1.7320508], m = (x, k) => x - k * Math.round(x / k), g = [[m(u, r[0]), m(v, r[1])], [m(u + r[0] / 2, r[0]), m(v + r[1] / 2, r[1])]]; return s / 2 - Math.min(h(...g[0]), h(...g[1])) + 0 * (a + b); };
    const dome = ellipsoid([uc, vc, -0.003], [0.037, 0.0275, 0.0215]), rim = (u, v, w) => smax((el(u, v) - 1) * 0.0305, A(w + 0.0055) - 0.0048, 0.004);
    P.push({ name: 'kame_shell', f: pl.in((u, v, w) => { const e = hex(u - uc, v - vc), g = 0.0011 * (1 - ss(0.0004, 0.0026, e)) * ss(-0.006, -0.012, w); return smax(smax(smin(dome(u, v, w) + g, rim(u, v, w), 0.002), w - 0.0002, 0.001), 0.001 - v, 0.003); }), bounds: bd([-0.075, -0.004, -0.012], [0.02, 0.07, 0.082]), res: 0.0012, error: 0.00008, zone: pl.in((u, v, w) => [w > -0.0125 && el(u, v) > 0.8 ? Math.max(0.885 - el(u, v), -w - 0.0125) * 0.03 : FAR, w < -0.008 && el(u, v) < 0.88 ? hex(u - uc, v - vc) - 0.0009 : FAR]) });
    const o2 = (u, v) => (el(u, v) - 0.93) * 0.0305, fp = pl.in((u, v, w) => smax((el(u, v) - 1.0) * 0.0305, A(w + 0.0012) - 0.0018, 0.001));
    // 金属の土台とネックはひとつづき
    P.push({ name: 'kame_neck', f: (x, y, z) => smax(smax(smin(fp(x, y, z), ironNeck(x, y, z), 0.013), 0.0008 - y, 0.002), ironTop(y, z), 0.0012), bounds: bd([-0.055, -0.003, -0.062], [0.022, 0.092, 0.082]), res: 0.0013, error: 0.00008 });
    ironFace('kame_face', pl, o2);
    const head = ellipsoid([0.0865, 0.0465, -0.0085], [0.0155, 0.0148, 0.0135]), neck = capsule([0.064, 0.04, -0.0065], [0.084, 0.0455, -0.008], 0.008, 0.0085);
    const flip = [leaf([0.0605, 0.0665, -0.0065], [0.55, 1, -0.1], [0, 0.1, 1], [0.0175, 0.0082, 0.0042]), leaf([0.0745, 0.0125, -0.0065], [1, -0.42, -0.1], [0, 0.1, 1], [0.0165, 0.008, 0.0042]), leaf([0.0105, 0.0605, -0.0085], [-0.5, 1, -0.1], [0, 0.1, 1], [0.0125, 0.007, 0.004]), leaf([-0.0065, 0.0135, -0.0085], [-1, -0.45, -0.1], [0, 0.1, 1], [0.0125, 0.0068, 0.004])];
    P.push({ name: 'kame_skin', f: (x, y, z) => { const [u, v, w] = pl.uv(x, y, z); let d = smin(head(u, v, w), neck(u, v, w), 0.006); for (const q of flip) d = Math.min(d, q(u, v, w)); return smax(smax(d, w - 0.001, 0.002), 0.001 - y, 0.002); }, bounds: bd([-0.075, -0.003, -0.026], [0.02, 0.08, 0.108]), res: 0.0012, error: 0.00009, zone: pl.in((u, v, w) => [Math.min(...[[0.0785, 0.0425], [0.0975, 0.0435]].map(([a, b]) => len((u - a), (v - b) * 1.3) - 0.0027)) + (w > -0.012 ? 0.03 : 0), Math.max(A(len(u - 0.0882, v - 0.0445) - 0.0036) - 0.00055, v - 0.0428) + (w > -0.012 ? 0.03 : 0)]) });
    const eyes = [[0.0818, 0.0495], [0.0942, 0.0502]];
    P.push({ name: 'kame_eye', f: pl.in((u, v, w) => { let d = 9; for (const [a, b] of eyes) d = Math.min(d, ellipsoid([a, b, -0.0205], [0.0026, 0.0034, 0.0022])(u, v, w)); return d; }), bounds: bd([-0.056, 0.02, 0.074], [-0.03, 0.042, 0.1]), res: 0.0006, error: 0.00004, zone: pl.in((u, v) => [Math.min(...eyes.map(([a, b]) => len(u - a - 0.0008, v - b - 0.0013) - 0.0011)), FAR]) });
  }

  // ── ひよこパター ── たまごのからに入ったひよこ。うしろを向いているので、構えると目が合う
  {
    const cz = 0.041, a = ax(69), nn = [0, -a[2], a[1]], axs = [[1, 0, 0], a, nn], at = (d, x = 0) => [x, a[1] * d, a[2] * d];
    const blade = box([-0.0085, 0.0155, cz], [0.0065, 0.0135, 0.047], 0.0045), post = box(at(0.047, -0.0055), [0.0055, 0.0215, 0.0056], 0.0012, axs), foot = box([-0.0072, 0.0285, 0.003], [0.0048, 0.0035, 0.0165], 0.0015), jog = box(at(0.0655, -0.0025), [0.0085, 0.0055, 0.0062], 0.0016, axs);
    const col = (x, y, z) => { const d = y * a[1] + z * a[2], n = y * nn[1] + z * nn[2]; return smax(len(x, n) - 0.0078, A(d - 0.078) - 0.011, 0.0012); };
    P.push({ name: 'hiyoko_blade', f: (x, y, z) => { let d = smin(blade(x, y, z), foot(x, y, z), 0.004); d = smin(d, smin(post(x, y, z), jog(x, y, z), 0.004), 0.004); return smin(d, col(x, y, z), 0.0025); }, bounds: bd([-0.022, -0.002, -0.05], [0.012, 0.095, 0.095]), res: 0.0012, error: 0.00006 });
    const trunk = ellipsoid([-0.044, 0.033, cz], [0.0345, 0.0318, 0.0345]), wing = [-1, 1].map((s) => leaf([-0.043, 0.034, cz + s * 0.0355], [-0.55, 0.5, s * 0.5], [0.25, 0.2, s], [0.0165, 0.0105, 0.0048]));
    const tuft = [[0, 0, 1], [-0.006, 0.55, 0.8], [0.006, -0.55, 0.8]].map(([x, l, h]) => capsule([-0.046 + x * 0.3, 0.062, cz + l * 0.004], [-0.05 + x, 0.062 + 0.0125 * h, cz + l * 0.0135], 0.0026, 0.0019));
    const f = (x, y, z) => { let d = trunk(x, y, z); for (const w of wing) d = smin(d, w(x, y, z), 0.004); for (const t of tuft) d = smin(d, t(x, y, z), 0.003); return smax(smax(d, 0.003 - y, 0.004), x + 0.0105, 0.002); };
    P.push({ name: 'hiyoko_body', f, bounds: bd([-0.085, -0.002, -0.014], [-0.006, 0.082, 0.096]), res: 0.0015, error: 0.0001, zone: (x, y, z) => [FAR, Math.max(A(z - cz) - 0.0013, 0.05 - y, -0.036 - x)] });
    // からは、ふちがぎざぎざ
    const zig = (x, z) => { const t = (Math.atan2(z - cz, x + 0.044) / (2 * Math.PI)) * 11, q = A(t - Math.floor(t) - 0.5) * 2; return 0.0205 + 0.0095 * q; };
    P.push({ name: 'hiyoko_shell', f: (x, y, z) => smax(smax(smax(ellipsoid([-0.044, 0.0315, cz], [0.0378, 0.0318, 0.0378])(x, y, z), (y - zig(x, z)) * 0.6, 0.0012), 0.001 - y, 0.005), x + 0.0105, 0.002), bounds: bd([-0.088, -0.003, -0.002], [-0.006, 0.036, 0.084]), res: 0.0013, error: 0.00009 });
    const eyes = [-1, 1].map((s) => [-0.0732, 0.0445, cz + s * 0.0125]);
    P.push({ name: 'hiyoko_eye', f: any(eyes.map((c) => ellipsoid(c, [0.0028, 0.0048, 0.0038]))), bounds: bd([-0.08, 0.037, 0.022], [-0.066, 0.052, 0.06]), res: 0.0006, error: 0.00004, zone: (x, y, z) => [Math.min(...eyes.map((c) => len(y - c[1] - 0.0018, z - c[2] - 0.001) - 0.0015)), FAR] });
    P.push({ name: 'hiyoko_cheek', f: decal(f, any([-1, 1].map((s) => ellipsoid([-0.07, 0.0372, cz + s * 0.0215], [0.012, 0.0028, 0.004])))), bounds: bd([-0.083, 0.029, 0.013], [-0.053, 0.042, 0.071]), res: 0.0007, error: 0.00005 });
    P.push({ name: 'hiyoko_beak', f: (x, y, z) => { const t = (-0.0755 - x) / 0.012, w = Math.max(0, 1 - t); return smax((len((y - 0.0385) / 0.62, z - cz) - 0.0072 * w - 0.0006) * 0.55, x + 0.0735, 0.001); }, bounds: bd([-0.091, 0.028, 0.03], [-0.07, 0.046, 0.052]), res: 0.0007, error: 0.00005, zone: (x, y) => [FAR, A(y - 0.0385) - 0.0004] });
  }
  return P;
}
