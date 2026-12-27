// 構え・スイング・待機ポーズ。標準の骨組みの上で「体の動き＋クラブの軌道」を決め、
// 腕と脚は IK で合わせる。体格が違うモデルでもクラブと足がずれない。
import { Quaternion } from 'three';
import { V, AX, D2R, rot, euler, basis, lerp, clamp, smooth, pchip, arc } from './math.js';

// ── キーフレーム ──
// t秒 / px,py,pz=骨盤のずれ(脚長比) / yp,yc=骨盤・胸の回旋(度,+で飛球方向) / sp,sc=側屈 / tl=前傾の倍率
// look=0:ボール 1:飛球方向 / h=手元の位置(address基準の肩中心から、腕長比) / a=シャフト角 / pl=その時の面の傾き(度)
// rf=右かかとの上がり, ry=右足の回り, lf=左足の回り
const FULL = [
  { n: 'アドレス', t: 0, px: 0, py: 0, pz: 0, yp: 0, yc: 0, sp: 0, sc: -4, tl: 1, look: 0, h: null, a: null, pl: null, rf: 0, ry: 0, lf: 0 },
  { n: 'テイクバック', t: 0.42, px: -0.02, py: 0, pz: 0, yp: -14, yc: -36, sp: 0, sc: 0, tl: 1, look: 0, h: [-0.56, -0.79, 0.26], a: -72, pl: 46, rf: 0, ry: 0, lf: 0 },
  { n: 'ハーフウェイ', t: 0.68, px: -0.035, py: -0.002, pz: 0, yp: -30, yc: -68, sp: 0, sc: 4, tl: 1, look: 0, h: [-0.83, -0.22, 0.16], a: -152, pl: 50, rf: 0, ry: 0, lf: 0 },
  { n: 'トップ', t: 1.08, px: -0.04, py: -0.004, pz: 0, yp: -44, yc: -95, sp: 0, sc: 8, tl: 1, look: 0, h: [-0.6, 0.34, -0.12], a: -248, pl: 50, rf: 0, ry: 0, lf: 0 },
  { n: 'ダウンスイング', t: 1.26, px: 0.025, py: -0.02, pz: 0, yp: -12, yc: -62, sp: 0, sc: 3, tl: 1.02, look: 0, h: [-0.72, -0.24, 0.1], a: -186, pl: 47, rf: 0.05, ry: 0, lf: 0 },
  { n: 'タメ', t: 1.35, px: 0.05, py: -0.022, pz: 0, yp: 16, yc: -28, sp: 0, sc: -4, tl: 1.02, look: 0, h: [-0.34, -0.81, 0.27], a: -108, pl: 47, rf: 0.14, ry: 6, lf: 0 },
  { n: 'インパクト', t: 1.42, px: 0.07, py: -0.006, pz: 0.01, yp: 34, yc: 6, sp: 0, sc: -10, tl: 1, look: 0, h: 'impact', a: null, pl: null, rf: 0.28, ry: 14, lf: 0 },
  { n: 'フォロー', t: 1.52, px: 0.08, py: 0, pz: 0.01, yp: 54, yc: 38, sp: 0, sc: -12, tl: 0.92, look: 0.06, h: [0.62, -0.76, 0.24], a: 74, pl: 47, rf: 0.45, ry: 24, lf: 0 },
  { n: '振り抜き', t: 1.66, px: 0.09, py: 0.006, pz: 0.005, yp: 72, yc: 72, sp: 0, sc: -8, tl: 0.68, look: 0.45, h: [0.86, -0.07, 0.07], a: 150, pl: 48, rf: 0.7, ry: 36, lf: 4 },
  { n: '巻き込み', t: 1.86, px: 0.1, py: 0.01, pz: 0, yp: 82, yc: 97, sp: 0, sc: -5, tl: 0.34, look: 0.85, h: [0.56, 0.26, -0.19], a: 190, pl: 34, rf: 0.9, ry: 46, lf: 7 },
  { n: 'フィニッシュ', t: 2.16, px: 0.105, py: 0.012, pz: 0, yp: 88, yc: 114, sp: 0, sc: -2, tl: 0.12, look: 1, h: [0.32, 0.53, -0.41], a: 281, pl: 21, rf: 1, ry: 52, lf: 8 },
  { n: 'フィニッシュ', t: 3.0, px: 0.105, py: 0.012, pz: 0, yp: 89, yc: 115, sp: 0, sc: -2, tl: 0.1, look: 1, h: [0.32, 0.52, -0.42], a: 283, pl: 20, rf: 1, ry: 53, lf: 8 },
];
const over = (base, o) => base.map((k, i) => ({ ...k, ...(o[i] || {}) }));
const IRON = over(FULL, {
  2: { a: -140 }, 3: { t: 1.0, yp: -38, yc: -86, a: -222, h: [-0.68, 0.2, -0.04] }, 4: { t: 1.17, a: -176 }, 5: { t: 1.26 }, 6: { t: 1.33 }, 7: { t: 1.43 }, 8: { t: 1.57 },
  9: { t: 1.76 }, 10: { t: 2.0, h: [0.36, 0.53, -0.46] }, 11: { h: [0.36, 0.52, -0.46] },
});
// ふわふわ: ゆったり大きく上げて、余韻を長く
const FUWA = over(FULL, {
  1: { t: 0.6, sc: -2 }, 2: { t: 0.98 }, 3: { t: 1.55, a: -254, yc: -98, px: -0.05, rf: 0 }, 4: { t: 1.76 }, 5: { t: 1.86 }, 6: { t: 1.94 }, 7: { t: 2.06 }, 8: { t: 2.24 },
  9: { t: 2.5 }, 10: { t: 2.85, py: 0.02 }, 11: { t: 4.0, py: 0.014 },
});
const PUTT = [
  { n: 'アドレス', t: 0, s: 0 }, { n: '静止', t: 0.25, s: 0 }, { n: 'テイクバック', t: 1.05, s: -1 }, { n: 'インパクト', t: 1.5, s: 0.02 }, { n: 'フォロー', t: 2.0, s: 1.15 }, { n: 'フィニッシュ', t: 3.0, s: 1.1 },
];
export const CLIPS = { full: FULL, iron: IRON, fuwa: FUWA, putt: PUTT };

const TRACK = ['px', 'py', 'pz', 'yp', 'yc', 'sp', 'sc', 'tl', 'look', 'rf', 'ry', 'lf', 'a', 'pl'];
const Z = AX.z;

// シャフト角(度)ごとのフェースの返り(度)。左右の手首の折れがどちらも小さくなるように決めた値
const TURN = pchip([-265, -248, -200, -155, -120, -76, 0, 74, 125, 155, 190, 225, 264], [158, 154, 146, 137, 115, 88, 0, 92, 136, 146, 158, 187, 226]);

export const FIN = { L: [0.5, -0.8, 0.3], R: [-0.5, -0.8, 0.75] }; // フィニッシュでのひじの向き（胸の座標系）
export const GRIP = { swing: { tl: 40, tr: 34, rl: -20, rr: 20 }, putt: { tl: 62, tr: 54, rl: -20, rr: 20 } }; // 握りの斜め具合と深さ（度）
// 構え: 手元を肩の真下からどれだけ前に置くか(腕長比)と前傾角
export const SETUP = { driver: { ahead: 0.12, tilt: 36 }, fuwa: { ahead: 0.12, tilt: 36 }, iron: { ahead: 0.18, tilt: 39 }, putter: { ahead: 0.16, tilt: 36 } };
// ── 喜びのジャンプ ── しゃがむ→蹴る→浮く→ひざで受ける。腰の高さ y・足の高さ f・かかと heel・腕 arm・ひざの曲げ tuck を時刻から決める
// n=回数（0 なら跳ばずにガッツポーズ） hi=跳ぶ高さ(m)
const JG = 9.8, herm = (u, d, a, va, b, vb) => { const s = clamp(u / d, 0, 1), s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * d * va + (3 * s2 - 2 * s3) * b + (s3 - s2) * d * vb; };
export function joy(t, n, hi) {
  const T = Math.sqrt((8 * hi) / JG), v = (JG * T) / 2, C = 0.3, P = 0.16, L = 0.17, e = 0.035, cyc = P + T + L, o = { y: 0, f: 0, heel: 0, tuck: 0, arm: 0, dip: 0, up: 0 }, low = n ? -0.13 : -0.05, end = C + n * cyc;
  o.arm = smooth(C - 0.04, C + P + 0.1, t) * (1 - smooth(end + 1.1, end + 1.9, t));
  if (t < C) o.y = herm(t, C, 0, 0, low, 0);
  else if (t < end) {
    const u = (t - C) % cyc; // いま何回目かに関係なく、同じ動きをくり返す
    if (u < P) { o.y = herm(u, P, low, 0, e, v); o.heel = smooth(0.25, 1, u / P); }
    else if (u < P + T) { const w = u - P, s = w / T; o.f = v * w - (JG * w * w) / 2; o.y = e + o.f; o.tuck = Math.sin(Math.PI * s) ** 1.3; o.heel = 1 - 0.55 * smooth(0.45, 1, s); o.up = Math.sin(Math.PI * s); }
    else { const w = u - P - T; o.y = herm(w, L, e, -v, low, 0); o.heel = 0.45 * (1 - smooth(0, 0.5, w / L)); }
  } else o.y = herm(t - end, 0.5, low, 0, 0, 0);
  o.dip = clamp(-o.y / 0.13, 0, 1); return o;
}
export class Swinger {
  constructor(rig) { this.rig = rig; this.rest = rig.off.hips.clone(); this.cache = {}; this.girth = 0; this.fit = {}; }
  // 体の太さ(0〜1)。太い体ほどボールから離れて構え、腕の通り道を空ける
  // 点検の「自動で直す」で決めた直し。{ クラブ: { g: 構えの遠さ, n: [[時刻, 幅, 手元x, y, z, シャフト角, 面の傾き], …] } }
  setFit(f) { this.fit = f || {}; this.cache = {}; }
  setGirth(g) { if (Math.abs(g - this.girth) < 1e-4) return false; this.girth = g; this.cache = {}; return true; }

  // 手とグリップの関係（標準の手の座標系）
  grip(S, spec) {
    const G = GRIP[spec.clip === 'putt' ? 'putt' : 'swing'], m = this.rig.m, h = m.hand, sg = S === 'left' ? 1 : -1, R = spec.r[0];
    const tilt = (S === 'left' ? G.tl : G.tr) * D2R;
    const D = V(sg * Math.sin(tilt), 0, Math.cos(tilt));                      // 手から見たシャフトの向き
    const c = V(sg * 0.066 * h, -(0.0128 * h + R), 0.001 * h);                // 手のひらの中でのシャフト中心
    const roll = (S === 'left' ? G.rl : G.rr) * D2R;                              // 握りの深さ
    // クラブ座標(X=フェース方向, -Y=ヘッド方向) → 手の座標
    const y = D.clone().negate(), pal = V(0, -1, 0).addScaledVector(D, D.y).normalize(); // 手のひらの向き
    const x = pal.clone().multiplyScalar(-sg), z = x.clone().cross(y);        // 左手の甲=+X, 右手のひら=+X
    const q = basis(x, y, z).multiply(rot(AX.y, roll));                       // 手の中でのクラブの向き
    return { q, c, D, R, at: S === 'left' ? 0.082 * Math.max(1, h * 0.96) : (0.082 + 0.077 * h) * Math.max(1, h * 0.98) };
  }
  // 指を丸めてグリップに触れさせる（手の座標系の回転を返す）
  curl(S, g, loose = 0) {
    const r = this.rig, sg = S === 'left' ? 1 : -1, H = S + 'Hand', out = {}; if (!r.fingers[S]) return out;
    const h = r.m.hand, distAxis = (p) => { const v = p.clone().sub(g.c); return v.addScaledVector(g.D, -v.dot(g.D)).length(); };
    const local = (b) => r.off[b];
    for (const [f, rf] of [['Index', 0.0078], ['Middle', 0.008], ['Ring', 0.0078], ['Little', 0.0069]]) {
      const names = ['Proximal', 'Intermediate', 'Distal'].map((s) => S + f + s); if (!r.map[names[2]]) continue;
      let p = local(names[0]).clone(); let q = new Quaternion();
      const seg = [local(names[1]).clone(), local(names[2]).clone(), local(names[2]).clone().multiplyScalar(0.95)];
      const axis = V(0, 0, 1).lerp(g.D, 0.85).normalize().multiplyScalar(-sg); // この軸で正回転 = 握る方向
      const lim = g.R + rf * h * 0.93;
      names.forEach((n, i) => {
        let best = q; const max = (i === 0 ? 100 : i === 1 ? 112 : 80);
        for (let a = i ? 4 : -12; a <= max; a += 1.5) {
          const t = rot(axis, a * D2R).multiply(q), e = seg[i].clone().applyQuaternion(t); let dmin = 9;
          for (const u of i ? [0.55, 0.8, 1] : [0.6, 0.8, 1]) dmin = Math.min(dmin, distAxis(p.clone().addScaledVector(e, u)));
          best = t; if (dmin <= lim + loose) break;
        }
        q = best; out[n] = q.clone(); p = p.clone().add(seg[i].clone().applyQuaternion(q));
      });
    }
    // 親指はシャフトに沿わせる
    const T = ['ThumbMetacarpal', 'ThumbProximal', 'ThumbDistal'].map((s) => S + s);
    if (r.map[T[2]]) {
      const rt = 0.0092 * h, on = (s, nx, ny) => { const n = V(nx * sg, ny, 0); n.addScaledVector(g.D, -n.dot(g.D)).normalize(); return g.c.clone().addScaledVector(g.D, s * h).addScaledVector(n, g.R + rt + loose); };
      const tg = S === 'left' ? [on(0.024, -0.98, 0.15), on(0.051, -0.86, -0.5), on(0.075, -0.6, -0.8)] : [on(0.022, -0.98, 0.1), on(0.045, -0.75, -0.66), on(0.062, -0.35, -0.94)];
      let p = local(T[0]).clone(); const seg = [local(T[1]), local(T[2]), local(T[2]).clone().multiplyScalar(0.8)];
      T.forEach((n, i) => { const q = arc(seg[i], tg[i].clone().sub(p)); out[n] = q; p = p.clone().add(seg[i].clone().applyQuaternion(q)); });
    }
    return out;
  }
  relaxed(S, amt = 1, fist = 0) {
    const sg = S === 'left' ? 1 : -1, out = {}, ax = V(0, 0, -sg);
    [['Index', 14], ['Middle', 20], ['Ring', 26], ['Little', 30]].forEach(([f, a]) => { let s = 0; ['Proximal', 'Intermediate', 'Distal'].forEach((g, i) => { s += lerp(a * [1, 1.15, 0.6][i] * amt, [80, 95, 62][i], fist); out[S + f + g] = rot(ax, s * D2R); }); });
    out[S + 'ThumbMetacarpal'] = rot(V(0, -sg, 0), -0.12); out[S + 'ThumbProximal'] = rot(V(0, -sg, 0), -0.25); out[S + 'ThumbDistal'] = rot(V(0, -sg, 0), -0.4);
    return out;
  }
  fingers(S, set) { const r = this.rig, H = r.q[S + 'Hand']; for (const b in set) if (r.q[b]) r.q[b].copy(H).multiply(set[b]); for (const f of ['Index', 'Middle', 'Ring', 'Little', 'Thumb']) for (const g of ['Metacarpal', 'Proximal', 'Intermediate', 'Distal']) { const b = S + f + g; if (r.q[b] && !set[b]) r.q[b].copy(H); } }

  torso(k, tilt) {
    const r = this.rig, L = r.m.leg, tp = tilt * 0.82 * (k.tl ?? 1) * D2R, tc = tilt * 1.12 * (k.tl ?? 1) * D2R;
    r.off.hips.set(this.rest.x + (k.px || 0) * L, this.rest.y + ((k.py || 0) - 0.022 - 0.0009 * tilt * (k.tl ?? 1)) * L, this.rest.z + ((k.pz || 0) - 0.0042 * tilt * (k.tl ?? 1)) * L);
    const P = euler(tp, (k.yp || 0) * D2R, (k.sp || 0) * D2R), C = euler(tc, (k.yc || 0) * D2R, (k.sc || 0) * D2R);
    // 180度を超える差でも遠回りしないよう、回旋は数値で分ける
    const mid = (u) => euler(lerp(tp, tc, u), lerp(k.yp || 0, k.yc || 0, u) * D2R, lerp(k.sp || 0, k.sc || 0, u) * D2R);
    r.q.hips.copy(P); r.q.spine.copy(mid(0.3)); r.q.chest.copy(mid(0.68)); r.q.upperChest.copy(C); r.q.leftShoulder.copy(C); r.q.rightShoulder.copy(C); r.q.neck.copy(C); r.q.head.copy(C);
    r.fk();
  }
  shoulders() { const p = this.rig.p; return p.leftUpperArm.clone().add(p.rightUpperArm).multiplyScalar(0.5); }

  // 体格とクラブから構えを自動計算
  setup(id, spec) {
    const key = id; if (this.cache[key]) return this.cache[key];
    const r = this.rig, gl = this.grip('left', spec), gr = this.grip('right', spec), lie = spec.lie * D2R, arm = r.m.arm, put = spec.clip === 'putt';
    const reach = put ? 0.9 : 0.975, tilt = SETUP[spec.base || id].tilt * (this.lean || 1), ahead = SETUP[spec.base || id].ahead + Math.max(0, r.off.leftUpperArm.clone().add(r.off.leftShoulder).x / arm - 0.285) * 2.8 + this.girth * 0.07 + (this.fit[id]?.g || 0); // 肩幅の広い体型・太い体型は少し離れて構える
    // クラブフィッティング: 理想の前傾で両手首がちょうど届く手元の高さを探し、そこからクラブの長さを決める
    const fr = Swinger.frame(0, lie), up0 = fr.D.clone().negate(), cq = basis(fr.F, up0, fr.F.clone().cross(up0));
    const wr = (g, S, H) => H.clone().addScaledVector(fr.D, g.at - gl.at).sub(g.c.clone().applyQuaternion(cq.clone().multiply(g.q.clone().invert()))).distanceTo(r.p[S + 'UpperArm']);
    this.torso({ tl: 1, sc: -4 }, tilt); const S0 = this.shoulders(); let lo = 0.2, hi = S0.y - 0.15, H0;
    for (let i = 0; i < 26; i++) { const y = (lo + hi) / 2; H0 = V(spec.ballX * 0.35, y, S0.z + ahead * arm); Math.max(wr(gl, 'left', H0), wr(gr, 'right', H0)) > reach * arm ? (lo = y) : (hi = y); }
    const Lg = H0.y / Math.sin(lie); spec = { ...spec, L: Lg + gl.at };
    const ground = V(H0.x, 0, H0.z + Lg * Math.cos(lie));
    const ball = V(spec.ballX, spec.tee, ground.z + spec.headZ);
    const st = Math.max(spec.stance * (r.m.leg / 0.79), this.lean ? 2.1 * r.off.leftUpperLeg.x : 0); // 脚の付け根が広い動物は、足もその幅に開く
    return (this.cache[key] = { id, spec, tilt, S0, H0, ball, ground, gl, gr, Lg, st, arm, curl: { left: this.curl('left', gl), right: this.curl('right', gr) }, tracks: this.tracks(CLIPS[spec.clip], put) });
  }
  tracks(keys, put) {
    const xs = keys.map((k) => k.t), T = { keys, end: xs[xs.length - 1] };
    if (put) { T.s = pchip(xs, keys.map((k) => k.s)); return T; }
    for (const c of TRACK) if (c !== 'a' && c !== 'pl') T[c] = pchip(xs, keys.map((k) => k[c]));
    return T;
  }
  duration(id, spec) { return this.setup(id, spec).tracks.end; }
  impact(id, spec) { return this.setup(id, spec).tracks.keys.find((k) => k.n === 'インパクト').t; }

  // クラブの目標: 左手のグリップ点 H, ヘッド方向 D, フェース方向 F
  // 上げるとフェースが開き（左手の甲がスイング面と平行）、当たる瞬間に戻り、振り抜きで返る
  static frame(a, pl, turn = 0) {
    const U = V(0, Math.sin(pl), -Math.cos(pl)), N = AX.x.clone().cross(U), w = turn * TURN(a / D2R) * D2R * smooth(0, 70 * D2R, Math.abs(a)) * (a < 0 ? 1 : -1);
    const F = AX.x.clone().multiplyScalar(Math.cos(a)).addScaledVector(U, Math.sin(a));
    return { D: U.clone().multiplyScalar(-Math.cos(a)).addScaledVector(AX.x, Math.sin(a)), F: F.multiplyScalar(Math.cos(w)).addScaledVector(N, Math.sin(w)) };
  }

  pose(id, spec, t) {
    const s = this.setup(id, spec), T = s.tracks, r = this.rig, put = !!T.s, t0 = clamp(t, 0, T.end);
    let k = {}, H, a, pl, imp = 0;
    const lie = spec.lie * D2R;
    if (put) {
      const u = T.s(t0), ang = 15 * D2R * u;
      k = { px: 0, py: 0, pz: 0, yp: 0, yc: u * 5, sp: 0, sc: -3 - u * 5.5, tl: 1, look: smooth(0.75, 1.2, u) * smooth(2.0, 2.7, t0) * 0.55, rf: 0, ry: 0, lf: 0 };
      this.torso({ tl: 1, sc: -4 }, s.tilt);
      const piv = s.S0.clone(), U = V(0, Math.sin(lie), -Math.cos(lie)), N = AX.x.clone().cross(U); // 振り子の軸
      H = s.H0.clone().sub(piv).applyQuaternion(rot(N, ang)).add(piv); a = ang; pl = lie;
      const lift = Math.max(0, 0.012 * u * u); H.y += lift * 0.5;
    } else {
      for (const c of TRACK) if (T[c]) k[c] = T[c](t0);
      if (!s.path) { // 手元とシャフト角の軌道（アドレスとインパクトは構えの計算値を使う）
        const xs = T.keys.map((q) => q.t), hs = T.keys.map((q) => (q.h === null ? s.H0.clone() : q.h === 'impact' ? s.H0.clone().add(V(0.055, 0.012, -0.005)) : V(...q.h).multiplyScalar(s.arm).add(s.S0)));
        const ax = T.keys.map((q, i) => (q.a === null ? Math.atan2(s.ball.x - spec.faceX - 0.022 - hs[i].x, s.Lg) : q.a * D2R)), pp = T.keys.map((q, i) => (q.pl === null ? Math.asin(clamp(hs[i].y / s.Lg, 0, 0.98)) : q.pl * D2R));
        s.path = { x: pchip(xs, hs.map((h) => h.x)), y: pchip(xs, hs.map((h) => h.y)), z: pchip(xs, hs.map((h) => h.z)), a: pchip(xs, ax), pl: pchip(xs, pp) };
      }
      H = V(s.path.x(t0), s.path.y(t0), s.path.z(t0)); a = s.path.a(t0); pl = s.path.pl(t0);
      const hit = T.keys.find((q) => q.n === 'インパクト').t; for (const [ft, w, x, y, z, da, dp] of this.fit[id]?.n || []) { const e = Math.exp(-(((t0 - ft) / w) ** 2)) * smooth(0, 0.2, t0) * smooth(0.02, 0.12, Math.abs(t0 - hit)); H.x += x * e; H.y += y * e; H.z += z * e; a += da * e; pl += dp * e; } // 構えと当たる瞬間は動かさない
    }
    this.torso(k, s.tilt); this.feet(s, k);
    if (this.girth && !put) H.addScaledVector(V(0, 0, 1).applyQuaternion(r.q.upperChest), this.girth * 0.011 * smooth(25, 80, Math.abs(k.yc)));
    // 頭
    const far = V(8, 0.7, 1.2), look = s.ball.clone().lerp(far, smooth(0, 1, k.look)); 
    this.head(look, k.look, k.yc);
    // 腕とクラブ（届かない分は手元を肩へ寄せる）
    const fr = Swinger.frame(a, pl, put ? 0 : 1), cq = basis(fr.F, fr.D.clone().negate(), fr.F.clone().cross(fr.D.clone().negate()));
    this.hold(s, H, cq, this.poles(k, t0, T));
    // 外から入れたモデルは頭と肩の比率がまちまちなので、手が頭へ近づきすぎたら手元ごと離す
    if (this.headR && !put) for (let i = 0; i < 4; i++) { r.fk(); const v = V(0, 0, 0); for (const S of ['left', 'right']) { const d = r.p[S + 'Hand'].clone().sub(r.p.head), l = d.length() || 1; if (l < this.headR) v.addScaledVector(d, (this.headR - l) / l); } if (v.length() < 5e-4) break; H.add(v); this.hold(s, H, cq, this.poles(k, t0, T)); }
    r.fk(); this.fingers('left', s.curl.left); this.fingers('right', s.curl.right); r.fk();
    return { phase: this.phase(T, t0), H, cq };
  }
  phase(T, t) { const K = T.keys; let i = 0; while (i < K.length - 1 && t >= (K[i].t + K[i + 1].t) / 2) i++; return K[i].n; }
  poles(k, t, T) {
    // ひじの向き（胸の座標系で指定）: 構え→トップ→フィニッシュ
    const C = this.rig.q.upperChest, w = T.s ? 0 : smooth(-20, -90, k.yc), f = T.s ? 0 : smooth(20, 100, k.yc);
    const L = V(0.55, -0.45, -0.7).lerp(V(0.2, -0.95, 0.1), w).lerp(V(...FIN.L), f);
    const R = V(-0.6, -0.55, -0.6).lerp(V(-0.45, -0.85, -0.3), w).lerp(V(...FIN.R), f);
    if (T.s) { L.set(0.75, -0.25, -0.6); R.set(-0.75, -0.25, -0.6); }
    return { left: L.applyQuaternion(C), right: R.applyQuaternion(C) };
  }
  head(look, amt, yc) {
    const r = this.rig, C = r.q.upperChest, dir = look.clone().sub(r.p.head).normalize();
    let yaw = Math.atan2(dir.x, dir.z), pitch = -Math.asin(clamp(dir.y, -1, 1)) * lerp(0.7, 0.9, clamp(amt, 0, 1));
    const cy = (yc || 0) * D2R, lim = 72 * D2R; yaw = clamp(yaw, cy - lim, cy + lim);
    const q = rot(AX.y, yaw).multiply(rot(AX.x, pitch));
    const roll = (yc < 0 ? yc * 0.07 : yc * 0.02) * D2R; q.multiply(rot(AX.z, roll));
    r.q.head.copy(q); r.q.neck.copy(C).slerp(q, 0.5); r.fk();
  }
  // 両手でクラブを持つ
  hold(s, H, cq, pole) {
    const r = this.rig, S = ['left', 'right'], g = { left: s.gl, right: s.gr }, hq = {}, D = V(0, -1, 0).applyQuaternion(cq);
    for (const k of S) hq[k] = cq.clone().multiply(g[k].q.clone().invert());
    const base = r.q.upperChest.clone(), tgt = {}, h = H.clone();
    const wrists = () => { for (const k of S) { const pt = h.clone().addScaledVector(D, g[k].at - s.gl.at); tgt[k] = pt.sub(g[k].c.clone().applyQuaternion(hq[k])); } };
    for (let it = 0; it < 10; it++) {
      wrists();
      // 肩甲骨を目標へ寄せる
      for (const k of S) {
        const c = r.p[k + 'Shoulder'], to = tgt[k].clone().sub(c).normalize(), sg = k === 'left' ? 1 : -1, side = V(sg, 0, 0).applyQuaternion(base);
        const need = clamp((tgt[k].distanceTo(r.p[k + 'UpperArm']) / s.arm - 0.86) / 0.14, 0, 1), lift = smooth(0.1, 0.9, to.y);
        const q = new Quaternion().slerp(arc(side, to), 0.13 * need + 0.13 * lift); r.q[k + 'Shoulder'].copy(q.multiply(base));
      }
      r.fk(); let mv = 0;
      for (const k of S) { const d = tgt[k].clone().sub(r.p[k + 'UpperArm']), e = d.length() - s.arm * 0.992; if (e > 0) { h.addScaledVector(d.normalize(), -e * 1.02); mv = Math.max(mv, e); wrists(); } }
      if (mv < 1e-4) break;
    }
    for (const k of S) r.arm(k, tgt[k], pole[k], hq[k]);
    this.last = { pull: h.distanceTo(H), hq, cq, tgt };
  }
  feet(s, k) {
    const r = this.rig, L = r.m.leg;
    const foot = (S, x, z, yaw, heel) => { const q = rot(AX.y, yaw), fq = q.clone().multiply(rot(AX.x, heel)); const toe = V(x, r.restPos[S + 'Toes']?.y ?? r.restPos[S + 'Foot'].y, z); toe.y += Math.sin(heel) * 0.03; const off = r.map[S + 'Toes'] ? r.off[S + 'Toes'] : V(0, 0, 0.1); return { p: toe.sub(off.clone().applyQuaternion(fq)), fq, tq: q }; };
    const tz = r.p.hips.z * 0 + this.rest.z + (r.map.leftToes ? r.off.leftToes.z : 0.1) - 0.02;
    const fl = foot('left', s.st / 2 + 0.02, tz, (16 + (k.lf || 0)) * D2R, 0), fr = foot('right', -s.st / 2 - 0.005 + (k.rf || 0) * 0.055, tz + (k.rf || 0) * 0.02, (-9 + (k.ry || 0)) * D2R, (k.rf || 0) * 52 * D2R);
    const reach = L * 0.996; for (let i = 0; i < 6; i++) { let dn = 0; for (const [S, f] of [['left', fl], ['right', fr]]) dn = Math.max(dn, r.p[S + 'UpperLeg'].distanceTo(f.p) - reach); if (dn <= 0) break; this.shift(-dn * 1.05); }
    const py = V(0, 0, 1).applyQuaternion(r.q.hips); py.y = 0;
    const pole = (f) => V(0, 0, 1).applyQuaternion(f.tq).multiplyScalar(1.4).add(py.clone().normalize()).normalize();
    r.leg('left', fl.p, pole(fl), fl.fq, fl.tq); r.leg('right', fr.p, pole(fr), fr.fq, fr.tq);
  }
  shift(dy) { this.rig.off.hips.y += dy; this.rig.fk(); }

  // 立ち姿: 左手でクラブを持ち、右手は腰
  idle(id, spec, t, v = 0, J = null) {
    const s = this.setup(id, spec), r = this.rig, m = r.m, b = Math.sin(t * 1.7), sw = Math.sin(t * 0.8), f = v ? -1 : 1;
    const kl = r.m.leg / 0.79, dip = J ? J.dip : 0, A = J ? J.arm : 0, up = J ? J.up : 0;
    this.torso({ px: -0.022 + sw * 0.004, py: 0.008 + b * 0.0012 + (J ? (J.y * kl) / r.m.leg : 0), pz: -0.075 * dip, yp: v ? 5 : -9, yc: v ? -4 : 7, sp: v ? 1.5 : 3.5, sc: (v ? -1 : -3.5) + sw * 0.5, tl: dip }, 17);
    r.q.upperChest.multiply(rot(AX.x, (b * 0.8 - 1 - up * 5) * D2R)); r.fk();
    const hq = rot(AX.y, (v ? 3 : -7) * D2R + sw * 0.03).multiply(rot(AX.z, (v ? -2 : 5) * D2R)).multiply(rot(AX.x, (1 + b * 0.5 + dip * 7 - up * 8 - A * 3) * D2R)); r.q.head.copy(hq); r.q.neck.copy(r.q.upperChest).slerp(hq, 0.5); r.fk();
    // クラブ: ヘッドを左前の地面へ
    const yaw = (v ? 38 : 32) * D2R, hy = r.p.leftUpperArm.y - m.arm * 0.985, lieA = spec.lie * D2R; let el = 1; for (let i = 0; i < 8; i++) el = Math.asin(clamp((hy - 0.004 - 0.085 * Math.sin(Math.max(0, el - lieA))) / s.Lg, 0.2, 0.97)); // つま先が芝に沈まない高さ
    const lift = A * (0.45 + 0.55 * up); el -= lift * 0.42; // 喜ぶ間は、クラブを地面から浮かせる
    const out = V(Math.sin(yaw), 0, Math.cos(yaw)), D = out.clone().multiplyScalar(Math.cos(el)).add(V(0, -Math.sin(el), 0)), U = D.clone().negate();
    const F = out.clone().cross(V(0, 1, 0)).negate().normalize(); const cq = basis(F, U, F.clone().cross(U));
    const H = V(r.p.leftUpperArm.x + 0.085, hy, r.p.leftUpperArm.z + 0.13).add(V(0.05, 0.13, 0.05).multiplyScalar(lift)); // 握りの中心
    const q = cq.clone().multiply(s.gl.q.clone().invert());
    r.arm('left', H.clone().sub(s.gl.c.clone().applyQuaternion(q)), V(0.6, -0.1, -0.8), q);
    // 右手を腰へ
    const hip = r.p.hips.clone().lerp(r.p.spine, 0.75), wq = V(-Math.max(((v ? 0.215 : 0.178) * r.m.height) / (v ? 1.54 : 1.41), (this.wide || 0) + 0.015), (0.035 * r.m.height) / (v ? 1.54 : 1.41), 0.0).applyQuaternion(r.q.hips).add(hip);
    const rq = basis(V(-0.42, 0.62, -0.66).normalize(), V(0, 0, 0), V(0, 0, 0));
    const fx = V(0.38, -0.62, 0.69).normalize(), pal = V(1, 0.25, -0.3); pal.addScaledVector(fx, -pal.dot(fx)).normalize(); const X = fx.clone().negate(), Y = pal.clone().negate(), Zz = X.clone().cross(Y);
    const rq0 = basis(X, Y, Zz); if (!A && !dip) r.arm('right', wq, V(-1, 0.0, -0.45), rq0);
    else { // 腰から外を回して、こぶしを頭の横へ突き上げる
      const S1 = r.p.rightUpperArm, a = m.arm, C = r.q.upperChest, top = V(-0.2, 0.86 + 0.08 * up - 0.1 * dip, 0.2).multiplyScalar(a).applyQuaternion(C).add(S1), mid = V(-0.72, 0.02, 0.62).multiplyScalar(a).applyQuaternion(C).add(S1), from = wq.clone().add(V(-0.03, -0.05, -0.02).multiplyScalar(dip * (1 - A)));
      const f1 = V(0.1, 0.98, 0.05).normalize(), p1 = V(0.75, 0, 0.66); p1.addScaledVector(f1, -p1.dot(f1)).normalize(); const X1 = f1.clone().negate(), Y1 = p1.clone().negate(), q1 = C.clone().multiply(basis(X1, Y1, X1.clone().cross(Y1)));
      const to = from.multiplyScalar((1 - A) ** 2).addScaledVector(mid, 2 * A * (1 - A)).addScaledVector(top, A * A); r.arm('right', to, V(-1, 0, -0.45).lerp(V(-0.9, -0.35, 0.3), A), rq0.slerp(q1, smooth(0.1, 0.9, A)));
    }
    this.last = null; this.stand(v, J);
    r.fk(); this.fingers('left', s.curl.left); this.fingers('right', this.relaxed('right', 0.9, smooth(0.15, 0.7, A))); r.fk();
    return { phase: '待機', H, cq };
  }
  // ── 喜怒哀楽 ── emotes.js の姿勢 P を骨へ。w は立ち姿との混ぜ具合
  act(id, spec, t, v, P, w) {
    const r = this.rig; if (w < 1) { this.idle(id, spec, t, v); this.keep = { q: Object.fromEntries(Object.entries(r.q).map(([b, q]) => [b, q.clone()])), h: r.off.hips.clone(), tw: { left: r.twist.left, right: r.twist.right } }; }
    const s = this.setup(id, spec), kl = r.m.leg / 0.79, a = r.m.arm, L = r.m.leg, Q = euler((P.pitch || 0) * D2R, (P.yaw || 0) * D2R, (P.roll || 0) * D2R);
    // 体ごとの回転（中心の高さ ph のまわり）
    const pv = V(0, (P.ph || 0) * kl, (P.pz || 0) * kl), base = pv.clone().sub(pv.clone().applyQuaternion(Q)).add(V(0, (P.f || 0) * kl, -(P.back || 0) * kl)); this.whole = { q: Q, p: base };
    this.torso({ px: ((P.x || 0) * kl) / L, py: ((P.y || 0) * kl) / L + 0.022, pz: ((P.z || 0) * kl) / L }, 0);
    { const h = (P.hip || 0) * D2R, c = (P.lean || 0) * D2R, m = (u) => euler(lerp(h, c, u), lerp(P.yp || 0, P.yc || 0, u) * D2R, lerp(P.sp || 0, P.sc || 0, u) * D2R); r.q.hips.copy(m(0)); r.q.spine.copy(m(0.3)); r.q.chest.copy(m(0.68)); const C = m(1); for (const b of ['upperChest', 'leftShoulder', 'rightShoulder']) r.q[b].copy(C); r.q.head.copy(C).multiply(rot(AX.y, (P.hy || 0) * D2R)).multiply(rot(AX.x, (P.hx || 0) * D2R)).multiply(rot(AX.z, (P.hz || 0) * D2R)); r.q.neck.copy(C).slerp(r.q.head, 0.5); }
    if (P.kneel) r.off.hips.y -= P.kneel * (r.p.leftUpperLeg.y - r.m.thigh - 0.055 * kl);
    r.fk();
    // 足
    const z0 = this.rest.z + (r.map.leftToes ? r.off.leftToes.z : 0.1) - 0.02, F = {};
    for (const [S, sg, f] of [['left', 1, P.fl], ['right', -1, P.fr]]) {
      const [o, y, z, yw, hl] = f || [0.02, 0, 0, 14, 0], q0 = rot(AX.y, sg * yw * D2R), q = q0.clone().multiply(rot(AX.x, hl * D2R)), toe = V(sg * (0.1 + o) * kl, (r.restPos[S + 'Toes']?.y ?? 0.02) + y * kl, z0 + (z + sg * 0.015) * kl), off = r.map[S + 'Toes'] ? r.off[S + 'Toes'] : V(0, 0, 0.1), p = toe.sub(off.clone().applyQuaternion(q));
      if (P.kneel) { const u = r.p[S + 'UpperLeg']; p.lerp(V(u.x + sg * 0.015 * kl, 0.13 * kl, u.z - r.m.shin * 0.985), P.kneel); p.y += Math.sin(Math.PI * P.kneel) * 0.04 * kl; q.slerp(q0.clone().multiply(rot(AX.x, 74 * D2R)), P.kneel); }
      F[S] = { p, q, q0, tq: hl > 0 && !y && !P.kneel && !P.f ? q0.clone() : q };
    }
    const reach = L * 0.998; for (const S in F) { const d = r.p[S + 'UpperLeg'].distanceTo(F[S].p) - reach; if (d > 0) { r.off.hips.y -= d * 1.05; r.fk(); } }
    for (const S in F) r.leg(S, F[S].p, V(0, P.kneel ? -0.35 * P.kneel : 0, 1).applyQuaternion(F[S].q0), F[S].q, F[S].tq);
    // 手。手首は前腕の向きに自然にそろえ、左手のクラブは地面と体をよける
    const C = r.q.upperChest.clone();
    for (const [S, sg, A] of [['left', 1, P.L], ['right', -1, P.R]]) {
      const side = (q) => V(sg * q[0], q[1], q[2]), U = r.p[S + 'UpperArm'], lift = smooth(0.3, 0.95, A.p[1]); if (lift) { r.q[S + 'Shoulder'].copy(rot(AX.z, sg * 14 * lift * D2R)).premultiply(C); r.fk(); }
      const T = side(A.p).multiplyScalar(a).applyQuaternion(C).add(U); if (A.w) T.lerp(side(A.at).multiplyScalar(kl).add(V(r.p.hips.x, 0, r.p.hips.z)), A.w); // 地面に手をつく
      const pole = side(A.e).applyQuaternion(C), palm = side(A.m).applyQuaternion(C); r.arm(S, T, pole, null);
      const f = V(sg, 0, 0).applyQuaternion(r.q[S + 'LowerArm']), pl = palm.addScaledVector(f, -palm.dot(f)).normalize(), X = f.clone().multiplyScalar(sg), Y = pl.negate(), hq = basis(X, Y, X.clone().cross(Y));
      if (S === 'left') {
        const Dh = s.gl.D, dir = () => Dh.clone().applyQuaternion(hq); if (A.d) hq.premultiply(new Quaternion().slerp(arc(dir(), V(...A.d).applyQuaternion(C)), A.dk ?? 1));
        for (let i = 0; i < 3; i++) { const g = s.gl.c.clone().applyQuaternion(hq).add(r.p.leftHand).applyQuaternion(Q).add(base), D = dir().applyQuaternion(Q), need = (0.05 - g.y) / s.Lg; if (D.y >= need) break; const h = V(D.x, 0, D.z); if (h.lengthSq() < 1e-4) h.set(0.3, 0, 1).applyQuaternion(Q).setY(0); h.normalize(); const y = clamp(need + 0.005, -1, 0.9), to = h.multiplyScalar(Math.sqrt(1 - y * y)).setY(y); hq.premultiply(Q.clone().invert().multiply(arc(D, to)).multiply(Q)); }
      }
      r.arm(S, T, pole, hq);
    }
    this.last = null; r.fk(); this.fingers('left', s.curl.left); this.fingers('right', this.relaxed('right', 0.7, P.R.g ?? 0.3));
    if (w < 1) { const K = this.keep, ang = (x, y) => x + Math.atan2(Math.sin(y - x), Math.cos(y - x)) * w; for (const b in r.q) r.q[b].slerpQuaternions(K.q[b], r.q[b].clone(), w); r.off.hips.lerpVectors(K.h, r.off.hips, w); for (const S of ['left', 'right']) { const A = K.tw[S], B = r.twist[S]; r.twist[S] = { upper: ang(A.upper, B.upper), lower: ang(A.lower, B.lower), wrist: B.wrist }; } }
    r.fk(); return { phase: '待機' };
  }
  // 手の中でクラブを回す・放る。金具の座標系での位置と向きを返す
  juggle(id, spec, P, handQ) {
    const g = this.setup(id, spec).gl, D = g.D.clone(), D1 = D.clone().lerp(AX.z, P.flat || 0).normalize(), q = rot(AX.x, (P.spin || 0) * D2R * (P.flat ? 1 : 0)).multiply(arc(D, D1)).multiply(g.q);
    const p = g.c.clone().add(V(0, 1, 0).applyQuaternion(q).multiplyScalar(g.at)); if (P.toss) p.add(V(0, P.toss, 0).applyQuaternion(handQ.clone().invert())); return { p, q };
  }
  stand(v, J) {
    const r = this.rig; const k = r.m.leg / 0.79, mk = (S, x, z, yaw) => { const R = S === 'right', q0 = rot(AX.y, yaw * D2R), tk = J ? J.tuck : 0, q = J ? q0.clone().multiply(rot(AX.x, (J.heel * 44 + tk * (R ? 26 : 4)) * D2R)) : q0, toe = V(x, (r.restPos[S + 'Toes']?.y ?? 0.02) + (J ? (J.f + tk * (R ? 0.13 : 0.035)) * k : 0), z - tk * (R ? 0.17 : 0.02) * k), off = r.map[S + 'Toes'] ? r.off[S + 'Toes'] : V(0, 0, 0.1); return { p: toe.sub(off.clone().applyQuaternion(q)), q, q0, tq: J ? q0.clone().slerp(q, clamp(J.f * 12, 0, 1)) : q }; };
    const z = this.rest.z + (r.map.leftToes ? r.off.leftToes.z : 0.1) - 0.02, hw = this.lean ? r.off.leftUpperLeg.x * 1.05 : 0; const wd = (f, s) => { const d = hw - s * f.p.x; if (d > 0) f.p.x += s * d; };
    const l = v ? mk('left', 0.15 * k, z + 0.03, 20) : mk('left', 0.105 * k, z + 0.055, 16), rr = v ? mk('right', -0.135 * k, z - 0.01, -16) : mk('right', -0.09 * k, z - 0.015, -10);
    wd(l, 1); wd(rr, -1); const reach = r.m.leg * 0.998; for (const [S, f] of [['left', l], ['right', rr]]) { const d = r.p[S + 'UpperLeg'].distanceTo(f.p) - reach; if (d > 0) { r.off.hips.y -= d * 1.05; r.fk(); } }
    const q = (f) => V(0, 0, 1).applyQuaternion(f.q0); r.leg('left', l.p, q(l), l.q, l.tq); r.leg('right', rr.p, q(rr), rr.q, rr.tq);
  }
  // 左手の金具に対するクラブの取り付け位置（グリップ端が原点のクラブ用）
  mount(id, spec) { const g = this.setup(id, spec).gl, p = g.c.clone().add(V(0, 1, 0).applyQuaternion(g.q).multiplyScalar(g.at)); return { q: g.q.clone(), p }; }
}
