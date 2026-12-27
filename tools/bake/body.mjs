// 素体（体・頭・手）の SDF とスキンウェイト
import { makeRig, ARM_DOWN, PARENT, HELPERS } from '../../src/core/skeleton.js';
import { loft, capsule, ellipsoid, sphere, smin, smax, ss, clamp, len, sub, add, dot, norm, mix } from './sdf.mjs';

const TORSO = {
  female: [[0.8, 0.085, 0.07, 0, -0.008], [0.84, 0.138, 0.094, 0, -0.012], [0.885, 0.157, 0.103, 0, -0.014], [0.93, 0.152, 0.097, 0, -0.01], [0.985, 0.128, 0.081, 0, 0], [1.04, 0.109, 0.072, 0, 0.003], [1.09, 0.11, 0.074, 0, 0.002], [1.15, 0.12, 0.081, 0, -0.002], [1.21, 0.127, 0.084, 0, -0.008], [1.262, 0.12, 0.076, 0, -0.016], [1.3, 0.085, 0.058, 0, -0.022], [1.33, 0.046, 0.046, 0, -0.022]],
  male: [[0.86, 0.09, 0.075, 0, -0.008], [0.9, 0.142, 0.098, 0, -0.012], [0.945, 0.158, 0.106, 0, -0.014], [1.0, 0.15, 0.1, 0, -0.008], [1.06, 0.14, 0.092, 0, 0], [1.12, 0.137, 0.09, 0, 0.002], [1.19, 0.15, 0.097, 0, 0], [1.265, 0.166, 0.107, 0, -0.002], [1.33, 0.17, 0.107, 0, -0.01], [1.38, 0.155, 0.09, 0, -0.018], [1.42, 0.105, 0.068, 0, -0.024], [1.455, 0.058, 0.058, 0, -0.024]],
};
const LEG = {
  female: [[0.045, 0.026, 0.034, 0.07, -0.024], [0.11, 0.0265, 0.0315, 0.0705, -0.02], [0.18, 0.029, 0.033, 0.0715, -0.018], [0.27, 0.041, 0.045, 0.0735, -0.016], [0.345, 0.0475, 0.0525, 0.0755, -0.014], [0.42, 0.045, 0.048, 0.0765, -0.003], [0.485, 0.0455, 0.05, 0.077, 0.006], [0.56, 0.0515, 0.056, 0.0785, 0.008], [0.66, 0.063, 0.069, 0.08, 0.005], [0.77, 0.074, 0.083, 0.081, -0.002], [0.85, 0.078, 0.09, 0.081, -0.008], [0.9, 0.07, 0.085, 0.08, -0.01]],
  male: [[0.05, 0.034, 0.042, 0.088, -0.028], [0.12, 0.0335, 0.04, 0.0885, -0.024], [0.2, 0.038, 0.043, 0.089, -0.022], [0.3, 0.053, 0.058, 0.0895, -0.02], [0.38, 0.059, 0.065, 0.09, -0.018], [0.455, 0.055, 0.058, 0.0905, -0.004], [0.52, 0.055, 0.06, 0.091, 0.006], [0.6, 0.062, 0.067, 0.0915, 0.008], [0.72, 0.074, 0.08, 0.091, 0.004], [0.83, 0.082, 0.092, 0.089, -0.004], [0.91, 0.083, 0.096, 0.088, -0.01], [0.96, 0.072, 0.088, 0.086, -0.01]],
};
const ARM = {
  female: [[-0.045, 0.012, 0.014], [-0.025, 0.031, 0.034], [0.005, 0.0385, 0.041], [0.04, 0.0405, 0.0425], [0.1, 0.0355, 0.0375], [0.17, 0.0315, 0.033], [0.245, 0.0285, 0.0295], [0.295, 0.03, 0.031], [0.36, 0.0255, 0.0275], [0.43, 0.0185, 0.022], [0.467, 0.016, 0.0215], [0.5, 0.013, 0.024]],
  male: [[-0.06, 0.014, 0.016], [-0.035, 0.041, 0.045], [0.005, 0.0545, 0.057], [0.05, 0.057, 0.058], [0.11, 0.05, 0.051], [0.19, 0.045, 0.046], [0.272, 0.039, 0.04], [0.33, 0.042, 0.043], [0.4, 0.036, 0.038], [0.48, 0.026, 0.031], [0.522, 0.022, 0.0295], [0.56, 0.017, 0.031]],
};
// 頭（あご先からの高さ, 半幅, 前面z, 背面z）
const HEAD = {
  female: [[-0.002, 0.013, 0.071, 0.042], [0.008, 0.0255, 0.0785, 0.016], [0.024, 0.0385, 0.0825, -0.014], [0.045, 0.0545, 0.0838, -0.044], [0.07, 0.0715, 0.0855, -0.074], [0.098, 0.0865, 0.0865, -0.093], [0.13, 0.0905, 0.0885, -0.103], [0.165, 0.0895, 0.088, -0.104], [0.2, 0.079, 0.075, -0.093], [0.23, 0.056, 0.05, -0.068], [0.247, 0.03, 0.022, -0.04], [0.252, 0.006, -0.002, -0.014]],
  male: [[-0.004, 0.02, 0.072, 0.034], [0.008, 0.0385, 0.08, 0.012], [0.026, 0.054, 0.086, -0.016], [0.048, 0.0695, 0.088, -0.046], [0.074, 0.0835, 0.088, -0.078], [0.102, 0.0895, 0.0875, -0.097], [0.135, 0.093, 0.0905, -0.107], [0.172, 0.092, 0.09, -0.108], [0.208, 0.081, 0.077, -0.097], [0.239, 0.057, 0.051, -0.07], [0.257, 0.031, 0.022, -0.042], [0.262, 0.006, -0.002, -0.014]],
};

export function makeBody(gender) {
  const rig = makeRig(gender), { J, S } = rig, F = gender === 'female';
  const Y = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1];
  const torsoL = loft({ o: [0, 0, 0], axis: Y, u: X, w: Z, slices: TORSO[gender], n: 2.25 });
  const legL = loft({ o: [0, 0, 0], axis: Y, u: X, w: Z, slices: LEG[gender] });
  const ua = J.leftUpperArm, ax = [Math.cos(ARM_DOWN), -Math.sin(ARM_DOWN), 0], up = [Math.sin(ARM_DOWN), Math.cos(ARM_DOWN), 0];
  const armL = loft({ o: ua, axis: ax, u: up, w: Z, slices: ARM[gender] });
  const armLen = S.arm[0] + S.arm[1];
  const nz = J.neck[2];
  const neckL = loft({ o: [0, J.neck[1], 0], axis: Y, u: X, w: Z, slices: F ? [[-0.07, 0.05, 0.045, 0, nz - 0.004], [-0.02, 0.043, 0.042, 0, nz], [0.03, 0.0375, 0.039, 0, nz + 0.003], [0.13, 0.038, 0.04, 0, nz + 0.006]] : [[-0.07, 0.07, 0.056, 0, nz - 0.004], [-0.02, 0.059, 0.055, 0, nz], [0.03, 0.053, 0.053, 0, nz + 0.003], [0.13, 0.053, 0.053, 0, nz + 0.006]] });

  // 腕の軸に沿った位置 t と左右対称化
  const armT = (x, y, z) => (Math.abs(x) - ua[0]) * ax[0] + (y - ua[1]) * ax[1] + (z - ua[2]) * ax[2];
  const bust = F ? [ellipsoid([0.052, 1.178, 0.05], [0.05, 0.05, 0.046]), ellipsoid([0, 1.17, 0.03], [0.1, 0.055, 0.052])] : null;
  const pecs = F ? null : ellipsoid([0.07, 1.31, 0.052], [0.075, 0.055, 0.045]);
  const glute = ellipsoid(F ? [0.062, 0.872, -0.058] : [0.066, 0.93, -0.06], F ? [0.076, 0.075, 0.062] : [0.078, 0.074, 0.06]);

  const torso = (x, y, z, off = 0) => {
    const a = Math.abs(x); let d = torsoL(x, y, z, off);
    if (F) d = smin(smin(d, bust[0](a, y, z) - off, 0.03), bust[1](x, y, z) - off, 0.03);
    else d = smin(d, pecs(a, y, z) - off, 0.05);
    return smin(d, glute(a, y, z) - off, 0.05);
  };
  const arm = (x, y, z, off = 0) => armL(Math.abs(x), y, z, off);
  const crotch = F ? 0.8 : 0.86;
  const leg = (x, y, z, off = 0) => { const a = Math.abs(x), d = legL(a, y, z, off); return y < crotch + 0.02 ? smax(d, 0.0022 * ss(crotch + 0.02, crotch - 0.03, y) - a, 0.004) : d; };
  const neck = (x, y, z, off = 0) => neckL(x, y, z, off);
  const foot = (() => {
    const a = J.leftFoot, t = J.leftToes, h = ellipsoid([a[0], 0.03, a[2] - 0.022], [0.028, 0.03, 0.032]), m = capsule([a[0], 0.045, a[2] + 0.02], [t[0], 0.022, t[2] + 0.02], 0.027, 0.02);
    const kk = F ? 1 : 1.17, tq = [[-0.017, 0.045, 0.0118], [0.0, 0.049, 0.0088], [0.0125, 0.044, 0.0082], [0.0235, 0.036, 0.0078], [0.0325, 0.026, 0.0072]].map(([dx, dz, r]) => capsule([t[0] + (dx - 0.004) * kk, r * 1.15 * kk + 0.004, t[2] - 0.006], [t[0] + dx * kk, r * kk + 0.003, t[2] + dz * kk], r * 1.1 * kk, r * kk));
    const ball = ellipsoid([t[0] + 0.004, 0.022, t[2] + 0.002], [0.037 * kk, 0.019 * kk, 0.034 * kk]);
    return (x, y, z) => { const a2 = Math.abs(x); let d = smin(smin(h(a2, y, z), m(a2, y, z), 0.03), ball(a2, y, z), 0.02), q = 9; for (const c of tq) q = Math.min(q, c(a2, y, z)); return smin(d, q, 0.006); };
  })();

  // ── 手 ──
  const FN = ['Index', 'Middle', 'Ring', 'Little'], h = S.hand, r0 = S.fingerR;
  const seg = (b) => J['left' + b];
  const palmParts = FN.map((f, i) => capsule(add(J.leftHand, [0, 0, (0.012 - i * 0.008) * h]), add(seg(f + 'Proximal'), ax, -0.006), (F ? 0.0125 : 0.0145), r0 * 1.32));
  const thenar = capsule(add(seg('ThumbMetacarpal'), ax, -0.004), seg('ThumbProximal'), 0.0125 * h, 0.0098 * h);
  const hypo = ellipsoid(add(add(J.leftHand, ax, 0.03 * h), [0, 0, -0.022 * h]).map((v, i) => v - up[i] * 0.004), [0.02 * h, 0.022 * h, 0.012 * h]);
  const palmL = (x, y, z) => { let d = 9; for (const p of palmParts) d = smin(d, p(x, y, z), 0.02); d = smin(d, thenar(x, y, z), 0.022); return smin(d, hypo(x, y, z), 0.02); };
  const fing = FN.map((f, i) => {
    const k = [1, 1.03, 1, 0.88][i] * r0, p = [seg(f + 'Proximal'), seg(f + 'Intermediate'), seg(f + 'Distal'), J['_left' + f + 'Tip']];
    const a = capsule(add(p[0], ax, -0.008), p[1], k * 1.08, k), b = capsule(p[1], p[2], k, k * 0.93), c = capsule(p[2], add(p[3], norm(sub(p[3], p[2])), -k * 0.75), k * 0.93, k * 0.74);
    return (x, y, z) => Math.min(a(x, y, z), b(x, y, z), c(x, y, z));
  });
  const thumb = (() => {
    const p = [seg('ThumbMetacarpal'), seg('ThumbProximal'), seg('ThumbDistal'), J._leftThumbTip], k = r0 * 1.22;
    const a = capsule(p[1], p[2], k * 1.02, k * 0.97), b = capsule(p[2], add(p[3], norm(sub(p[3], p[2])), -k * 0.7), k * 0.98, k * 0.72);
    return (x, y, z) => Math.min(a(x, y, z), b(x, y, z));
  })();
  const handOnly = (x, y, z) => {
    const a = Math.abs(x); let d = palmL(a, y, z);
    for (const f of fing) d = smin(d, f(a, y, z), 0.006);
    return smin(d, thumb(a, y, z), 0.01);
  };

  // ── 頭 ──
  const cy = S.chin, hz = 0.004;
  const headL = loft({ o: [0, cy, hz], axis: Y, u: X, w: Z, n: 2.12, slices: HEAD[gender].map(([y, a, f, b]) => [y, a, (f - b) / 2, 0, (f + b) / 2]) });
  const k = S.headH / 0.252;
  const topR = F ? [0.0895, 0.087, 0.096] : [0.092, 0.09, 0.099], topC = [0, cy + 0.165 * k, hz + (F ? -0.008 : -0.009)];
  // 頭の丸み（上半分は楕円体で、厚みを変えても丸いまま）
  const skullD = (x, y, z, off = 0) => (y > topC[1] ? ellipsoid(topC, topR.map((r) => r + off))(x, y, z) : headL(x, y, z, off));
  const P = (x, y, z) => [x, cy + y, z + hz];
  const nose = capsule(P(0, 0.079 * k, 0.0825), P(0, 0.0575 * k, F ? 0.0915 : 0.0945), 0.0025, F ? 0.0038 : 0.0054);
  const noseTip = sphere(P(0, 0.0565 * k, F ? 0.0905 : 0.093), F ? 0.0044 : 0.0062);
  const cheek = F ? ellipsoid(P(0.037, 0.058 * k, 0.05), [0.026, 0.026, 0.027]) : ellipsoid(P(0.04, 0.052 * k, 0.05), [0.028, 0.026, 0.03]);
  const socket = ellipsoid(P(0.039, 0.094 * k, 0.1085), [0.038, 0.032, 0.0245]);
  const lips = ellipsoid(P(0, 0.031 * k, 0.0815), [0.014, 0.0062, 0.0052]);
  const chinB = ellipsoid(P(0, 0.008, 0.068), [0.016, 0.012, 0.015]);
  const earC = P(F ? 0.088 : 0.0905, 0.088 * k, -0.012), er = F ? 0.92 : 1.05;
  const ear = (x, y, z) => {
    // 少し外に開いた、くぼみのある耳
    let X0 = x - earC[0], Y0 = y - earC[1], Z0 = z - earC[2];
    const c = Math.cos(0.42), s = Math.sin(0.42), xx = X0 * c - -Z0 * s * -1, zz = Z0 * c + X0 * s; X0 = xx; Z0 = zz;
    const e = (rx, ry, rz, dx = 0, dy = 0, dz = 0) => ellipsoid([dx, dy, dz], [rx * er, ry * er, rz * er])(X0, Y0 - Z0 * -0.25, Z0);
    let d = e(0.0085, 0.029, 0.0175);
    d = smax(d, -e(0.008, 0.019, 0.0105, 0.0078, 0.003, 0.001), 0.006);
    return smin(d, e(0.005, 0.0085, 0.0065, 0.0005, -0.0215, 0.006), 0.008);
  };
  const skull = (x, y, z) => {
    const a = Math.abs(x); let d = headL(x, y, z);
    if (d > 0.08) return d;
    d = smin(d, cheek(a, y, z), 0.03);
    d = smax(d, -socket(a, y, z), 0.022);
    d = smin(d, chinB(x, y, z), 0.015);
    d = smin(d, lips(x, y, z), 0.01);
    d = smin(d, nose(x, y, z), 0.016);
    return smin(d, noseTip(x, y, z), 0.008);
  };
  const head = (x, y, z) => smin(skull(x, y, z), ear(Math.abs(x), y, z), 0.007);

  const clav = F ? capsule([0.018, 1.292, 0.018], [0.11, 1.306, -0.004], 0.0055, 0.004) : capsule([0.022, 1.41, 0.022], [0.14, 1.424, -0.004], 0.007, 0.005);
  const trap = F ? capsule([0.02, 1.312, -0.03], [0.122, 1.281, -0.02], 0.03, 0.034) : capsule([0.03, 1.432, -0.034], [0.158, 1.396, -0.022], 0.042, 0.047);
  const upper = (x, y, z, off = 0) => { let d = torso(x, y, z, off); if (y > cy - 0.35) { d = smin(d, trap(Math.abs(x), y, z) - off, 0.05); d = smin(d, neck(x, y, z, off), 0.045); } return d; };
  const body = (x, y, z) => {
    let d = upper(x, y, z);
    if (y < 1.1) d = smin(d, leg(x, y, z), F ? 0.03 : 0.034);
    if (y > cy - 0.2) d = smin(d, clav(Math.abs(x), y, z), 0.014);
    d = smin(d, arm(x, y, z), 0.04);
    return y < 0.2 ? smin(d, foot(x, y, z), 0.02) : d;
  };
  const skin = (x, y, z) => {
    let d = body(x, y, z);
    if (y > cy - 0.1) d = smin(d, head(x, y, z), 0.022);
    const t = armT(x, y, z);
    if (t > armLen - 0.05) d = smin(d, handOnly(x, y, z), 0.016);
    return d;
  };

  // ── スキンウェイト ──
  const segs = []; for (const f of [...FN.map((f) => [f + 'Proximal', f + 'Intermediate', f + 'Distal', f + 'Tip']), ['ThumbMetacarpal', 'ThumbProximal', 'ThumbDistal', 'ThumbTip']]) segs.push(f.map((b, i) => (i === 3 ? J['_left' + b] : J['left' + b])));
  function weights(x, y, z, o = {}) {
    const W = {}, put = (b, w) => { if (w > 1e-4) W[b] = (W[b] || 0) + w; };
    const s = x >= 0 ? 'left' : 'right', a = Math.abs(x), t = armT(x, y, z);
    if (o.head) return { head: 1 };
    // 腕らしさ
    const dA = arm(x, y, z), dT = Math.min(torso(x, y, z), leg(x, y, z));
    let wa = t > -0.06 ? ss(-0.035, 0.035, dT - dA) * ss(-0.045, 0.05, t) : 0;
    if (t > 0.12 && dA < dT) wa = Math.max(wa, ss(0.12, 0.17, t));
    if (o.noArm) wa = 0;
    if (wa > 0) {
      const L1 = S.arm[0], L2 = S.arm[1], w = L1 + L2, m = {}, q = (b, v) => { m[b] = (m[b] || 0) + v; };
      const wh = ss(w - 0.022, w + 0.018, t), wf = ss(L1 - 0.035, L1 + 0.035, t);
      const uu = clamp(t / (L1 * 0.92), 0, 1), v = clamp((t - L1 - 0.02) / (L2 - 0.03), 0, 1);
      const three = (u, A, B, C, k) => { if (u < 0.5) { q(A, k * (1 - u * 2)); q(B, k * u * 2); } else { q(B, k * (2 - u * 2)); q(C, k * (u * 2 - 1)); } };
      three(uu, s + 'UpperArmTwist0', s + 'UpperArmTwist1', s + 'UpperArm', 1 - wf);
      three(v, s + 'LowerArm', s + 'LowerArmTwist1', s + 'LowerArmTwist2', wf * (1 - wh));
      if (wh > 0) {
        // 指
        let best = null, bd = 9; segs.forEach((p, i) => { for (let k2 = 0; k2 < 3; k2++) { const d = capsule(p[k2], p[k2 + 1], 0)(a, y, z); if (d < bd) { bd = d; best = i; } } });
        const p = segs[best], names = best === 4 ? ['ThumbMetacarpal', 'ThumbProximal', 'ThumbDistal'] : ['Proximal', 'Intermediate', 'Distal'].map((g) => FN[best] + g);
        const prog = (k2, soft) => { const d = norm(sub(p[k2 + 1], p[k2])); return ss(-soft, soft, dot(sub([a, y, z], p[k2]), d)); };
        const soft = 0.006 * h;
        const w0 = best === 4 ? ss(-0.004, 0.03, dot(sub([a, y, z], p[0]), norm(sub(p[1], p[0])))) * ss(0.02 * h, 0.008 * h, bd) : prog(0, soft * 1.5) ;
        const w1 = prog(1, soft), w2 = prog(2, soft);
        q(s + 'Hand', wh * (1 - w0)); q(s + names[0], wh * w0 * (1 - w1)); q(s + names[1], wh * w0 * w1 * (1 - w2)); q(s + names[2], wh * w0 * w1 * w2);
      }
      for (const b in m) put(b, m[b] * wa);
    }
    const rest = 1 - wa;
    if (rest > 1e-4) {
      // 脚
      const ly = J.leftUpperLeg[1], mid = o.skirt ? 1 : mix(mix(mix(0.62, 0.12, ss(-0.075, 0.01, z)), 1, ss(0.004, 0.075, a)), 1, ss(crotch - 0.006, crotch - 0.07, y)); // 股の中心は腰についていく
      const wl = o.noLeg ? 0 : ss(ly + 0.05 - (o.belt || 0), ly - 0.085, y) * (o.skirt ? 0.88 : 1) * mid;
      if (wl > 0) {
        const lw = o.skirt ? 0.11 : mix(o.soft ?? 0.0015, 0.055, ss(crotch - 0.045, crotch + 0.02, y)), l = ss(-lw, lw, x), ky = J.leftLowerLeg[1], ay = J.leftFoot[1];
        for (const [sd, k2] of [['left', l], ['right', 1 - l]]) {
          const wk = ss(ky + 0.055, ky - 0.055, y), wf = o.shoe ? ss(ay + 0.085, ay + 0.03, y) : ss(ay + 0.035, ay - 0.012, y), wt = ss(J.leftToes[2] - 0.022, J.leftToes[2] + 0.016, z);
          const g = rest * wl * k2;
          put(sd + 'UpperLeg', g * (1 - wk)); put(sd + 'LowerLeg', g * wk * (1 - wf)); put(sd + 'Foot', g * wk * wf * (1 - wt)); put(sd + 'Toes', g * wk * wf * wt);
        }
      }
      const r2 = rest * (1 - wl);
      if (r2 > 0) {
        const chain = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head'], sf = [0, 0.05, 0.05, 0.05, 0.035, 0.03];
        let w = r2; const m = {};
        for (let i = chain.length - 1; i > 0; i--) { const yy = J[chain[i]][1] + (i === 4 ? 0.012 : 0), g = ss(yy - sf[i], yy + sf[i], y); m[chain[i]] = w * g; w *= 1 - g; }
        m.hips = w;
        const sh = ss(0.035, J.leftUpperArm[0] + 0.01, a) * ss(J.leftUpperArm[1] - 0.12, J.leftUpperArm[1] + 0.0, y) * 0.75;
        for (const b of ['chest', 'upperChest', 'neck']) if (m[b]) { put(s + 'Shoulder', m[b] * sh); m[b] *= 1 - sh; }
        for (const b in m) put(b, m[b]);
      }
    }
    return W;
  }
  return { gender, F, rig, J, S, crotch, upper, headL, skullD, torso, arm, leg, neck, foot, head, skull, body, skin, handOnly, armT, armLen, armAx: ax, armUp: up, armO: ua, armAt: armL.at, legAt: legL.at, torsoAt: torsoL.at, neckAt: neckL.at, headAt: headL.at, cy, hz, hk: k, weights, earC, bust };
}
