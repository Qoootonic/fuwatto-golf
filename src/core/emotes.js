// 喜怒哀楽のアクション。時刻 t（秒）と強さ lv（1〜3）から、全身の姿勢を決める。実際に骨を動かすのは swing.js の act()
// 姿勢の項目（書かなければ、まっすぐ立った姿）。長さは脚や腕の長さに合わせて伸び縮みする
//  x,y,z 腰のずれ / lean 前かがみ(度) hip 腰の前傾 / yp,yc 腰・胸の回旋 / sp,sc 側屈 / hx 顔を下へ hy 横へ hz かしげる
//  L,R 手: p 肩から手首まで（[外,上,前] 腕の長さ=1） e ひじの向き m 手のひらの向き d クラブの向き(左手) g にぎり具合 w,at 地面に手をつく度合いと位置（腰の真下から）
//  fl,fr 足: [外,上,前,つま先の開き,かかとの上がり] / kneel ひざ立ち
//  yaw,pitch,roll 体ごとの回転(度) ph,pz 回転の中心の高さと前後 f 地面からの高さ back 後ろへ下がる / spin クラブの回転(度) flat 回すときの向き toss クラブを放った高さ(m)
import { clamp, lerp, smooth } from './math.js';
import { joy } from './swing.js';

const on = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t)), wave = (t, hz, ph = 0) => Math.sin((t * hz + ph) * Math.PI * 2);
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const seq = (t, keys) => { // [[時刻, 値または配列], …] をなめらかにつなぐ
  if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [a, p] = keys[i - 1], [b, q] = keys[i], k = smooth(a, b, t); return Array.isArray(p) ? mix(p, q, k) : lerp(p, q, k); } return keys.at(-1)[1];
};
const AIR = 9.8, air = (hi) => Math.sqrt((8 * hi) / AIR);
// しゃがむ→跳ぶ→着地。at 秒目からしゃがみ始める。u=空中のどこか(0〜1、地上では 0 か 1)
const hop = (t, at, n, hi) => { const j = joy(Math.max(0, t - at), n, hi), T = air(hi), c = 0.33 + T, q = t - at - 0.3, i = clamp(Math.floor(q / c), 0, n - 1); return { ...j, y: j.y - j.f, i, u: clamp((q - i * c - 0.16) / T, 0, 1), end: at + 0.3 + n * c }; };
const DOWN = { p: [0.16, -0.95, 0.1], e: [0.5, 0, -0.9], m: [-1, 0, 0.1] }, FIST = { p: [0.22, 0.9, 0.18], e: [0.9, -0.3, 0.2], m: [-0.7, 0, 0.7], g: 1 }, HIP = { p: [0.32, -0.62, 0.0], e: [1, 0, -0.5], m: [-0.7, -0.2, -0.7], g: 0.6 };
// 高い所と低い所の間は、体の外・前を回して動かす（クラブが頭を通らない）
const arm = (a, b, k) => ({ p: mix(a.p, b.p, k).map((v, i) => v + [0.5, 0, 0.3][i] * 4 * k * (1 - k) * clamp(Math.abs(a.p[1] - b.p[1]) - 0.8, 0, 1)), e: mix(a.e, b.e, k), m: mix(a.m, b.m, k), g: lerp(a.g ?? 0.3, b.g ?? 0.3, k), d: a.d || b.d, dk: a.dk ?? b.dk });
// 終わりぎわに、上げた腕を先に下ろす
export const relax = (P, t, len) => { const k = smooth(len - 1, len - 0.4, t); if (k > 0) for (const s of ['L', 'R']) if (!P[s].w) P[s] = arm(P[s], DOWN, k); return P; };
const legs = (j, w = 0.02, tuck = 0) => { const a = [w, tuck * 0.2, tuck * 0.1, 12, j.heel * 44 + tuck * 10]; return { fl: a, fr: [...a] }; };

// 女性: 足をそろえ、ひざを寄せ、首をかしげる。男性: 足を開き、胸を張り、大きくゆっくり動く
const IN = (k, w = 0) => ({ fl: [lerp(0.02, -0.035, k), 0, 0.02 * k, lerp(14, -4, k), 0], fr: [lerp(0.02, -0.035, k), w * 0.1, 0.02 * k - w * 0.2, lerp(14, -4, k), w * 46] });
const OPEN = (k, o = 0.11) => ({ fl: [0.02 + o * k, 0, 0.02 * k, 14 + 10 * k, 0], fr: [0.02 + o * k, 0, -0.03 * k, 14 + 12 * k, 0] });
const SIDE = [0.72, -0.42, 0.56], PET = { p: [0.42, -0.72, 0.12], e: [0.7, 0, -0.7], m: [0, -1, 0.1], g: 0.05 }; // PET 手首を軽く反らせた手
export const KINDS = { joy: ['喜', 'よろこぶ', 'パー以上・対戦に勝ったとき'], anger: ['怒', 'くやしがる', 'ボギー・OB'], sad: ['哀', 'かなしむ', 'ダブルボギー以上・池・対戦に負けたとき'], fun: ['楽', 'たのしむ', 'ピンのそばに乗ったとき・引き分け'] };
// g 'f' 女性だけ・'m' 男性だけ（なければ共通） / name 表示名 / len 長さ(秒、lv で変わるものは関数) / face 表情 / fx [記号, 始まり, 終わり, 1秒あたりの数]
export const ACTS = {
  joy: {
    jump: { name: 'ガッツジャンプ', len: (lv) => 2.6 + 0.7 * Math.min(2, lv), face: 'happy', fx: [['spark', 0.4, 1.6, 9]], hop: (t, lv) => joy(t, Math.min(2, lv), 0.13 + 0.035 * lv) },
    spin: { g: 'f', name: 'くるくるジャンプ', len: (lv) => 2.3 + 0.75 * Math.min(2, lv), face: 'happy', fx: [['spark', 0.5, 2, 12], ['heart', 1.2, 2.8, 3]], pose(t, lv) {
      const n = Math.min(2, lv), j = hop(t, 0, n, 0.16 + 0.05 * lv), turns = lv > 2 ? 2 : 1, s = (u) => u * u * (3 - 2 * u), end = smooth(j.end - 0.1, j.end + 0.25, t), up = smooth(0.25, 0.5, t);
      const wing = { p: [0.72, 0.1 + 0.25 * j.up, 0.3], e: [0.3, -1, -0.2], m: [0, -1, 0.2] };
      return { ...j, x: 0, yaw: 360 * turns * (j.i + s(j.u)), lean: -4 * up, hz: 8 * end, L: arm(arm(DOWN, wing, up), { ...HIP, p: [0.45, -0.6, 0.35] }, end), R: arm(arm(DOWN, wing, up), FIST, end), ...legs(j, 0.0, j.up * 0.8), sc: -7 * end, yp: -8 * end };
    } },
    flip: { g: 'm', name: '宙返り', len: () => 3.3, face: 'happy', fx: [['spark', 1.25, 2.2, 14], ['dust', 1.25, 1.4, 40]], pose(t, lv) {
      const j = hop(t, 0.1, 1, 0.5 + 0.06 * lv), a = on(t, 0.05, 0.35, 0.4, 0.55), w = Math.sin(Math.PI * j.u) ** 0.7, end = smooth(j.end - 0.12, j.end + 0.2, t); // 横向きに 1 回転
      const wind = { p: [0.75, -0.35, 0.1], e: [0.3, -0.6, -0.8], m: [-0.6, -0.6, 0], g: 0.5 }, up = { p: [0.4, 0.82, 0.2], e: [1, -0.2, 0], m: [-0.4, 0, 1], g: 0.8 }, wide = { p: [0.95, 0.1, 0.12], e: [0, -1, -0.4], m: [0, -1, 0.2], g: 0.2 }, H = () => arm(arm(arm(DOWN, wind, smooth(0.05, 0.35, t)), wide, smooth(0.4, 0.6, t)), up, end), foot = [0.03 + 0.07 * w, 0.14 * w, 0, 14, j.heel * 40 * (1 - w) + 22 * w];
      return { ...j, roll: -360 * (0.5 - 0.5 * Math.cos(Math.PI * clamp(j.u * 1.02, 0, 1))), ph: 0.78, lean: 18 * j.dip * (1 - end), hip: 12 * j.dip, sc: 12 * a, sp: 6 * a, hx: -6 * end, L: H(), R: H(), fl: foot, fr: [...foot] };
    } },
    banzai: { name: 'ばんざいジャンプ', len: (lv) => 1.5 + 0.75 * (lv + 1), face: 'happy', fx: [['spark', 0.4, 2.6, 8], ['note', 0.6, 2.6, 2]], pose(t, lv) {
      const n = lv + 1, j = hop(t, 0, n, 0.15 + 0.03 * lv), k = smooth(0.2, 0.45, t), w = j.up, s = j.i % 2 ? 1 : -1, V = { p: [0.42 + 0.2 * w, 0.82 - 0.3 * j.dip, 0.1], e: [1, -0.4, 0], m: [-0.2, 0, 1], g: 0.05 };
      return { ...j, sc: s * 7 * w, lean: -7 * w + 6 * j.dip, hx: -10 * w, L: arm(DOWN, V, k), R: arm(DOWN, V, k), fl: [0.05 + 0.2 * w, 0.05 * w, 0, 14 + 14 * w, j.heel * 40], fr: [0.05 + 0.2 * w, 0.05 * w, 0, 14 + 14 * w, j.heel * 40] };
    } },
    hero: { g: 'm', name: 'クラブ回し', len: () => 4.1, face: 'smile', fx: [['spark', 2.75, 3.3, 22]], pose(t, lv) {
      const a = on(t, 0.1, 0.5, 2.15, 2.6), e = smooth(2.45, 2.8, t), T = 0.9, u = clamp((t - 1.65) / T, 0, 1), hi = 0.55 + 0.15 * lv, fwd = { p: [0.38, 0.05, 0.8], e: [0.6, -1, 0], m: [-1, 0, 0] }, top = { p: [0.32, 0.92, 0.12], e: [1, -0.2, 0], m: [-0.6, 0, 0.8] };
      const dip = on(t, 1.4, 1.62, 1.66, 1.85) + on(t, 2.5, 2.6, 2.62, 2.85);
      return { y: -0.05 * e - 0.07 * dip, yc: -12 * a + 14 * e, yp: 6 * e, lean: 3 - 6 * e, hx: -34 * on(t, 1.65, 1.85, 2.3, 2.6) - 5 * e, hy: 10 * a, sc: -4 * e, L: arm(arm(DOWN, fwd, smooth(0.1, 0.5, t)), top, e), R: arm(DOWN, HIP, smooth(0.1, 0.5, t)), fl: [0.02 + 0.13 * e, 0, 0, 14 + 12 * e, 0], fr: [0.02 + 0.13 * e, 0, 0, 14 + 12 * e, 0],
        flat: on(t, 0.3, 0.55, 2.45, 2.6), spin: 360 * (seq(t, [[0.45, 0], [1.65, 3]]) + 2 * u), toss: 4 * hi * u * (1 - u) };
    } },
    clap: { g: 'f', name: 'ぴょんぴょん拍手', len: (lv) => 1.7 + 0.62 * (lv + 1), face: 'happy', fx: [['spark', 0.3, 2.6, 7], ['heart', 0.5, 2.8, 2.5]], pose(t, lv) {
      const n = lv + 1, j = hop(t, 0.1, n, 0.075 + 0.015 * lv), k = smooth(0.05, 0.35, t), c = Math.abs(wave(t, 1.9)), s = j.i % 2 ? 1 : -1, H = { p: [-0.23 + 0.17 * c, -0.02, 0.52], e: [0.7, -0.8, -0.1], m: [-1, 0.1, 0.1], g: 0 }, back = (on) => [-0.03, 0.16 * j.up * on, -0.2 * j.up * on, 4, 26 * j.heel + 50 * j.up * on];
      return { ...j, x: 0.02 * s, lean: 3, sp: 3 * s * k, sc: -5 * s * k, hz: 9 * s * k, hx: -4 * k, L: { ...arm(DOWN, H, k), d: SIDE, dk: k }, R: arm(DOWN, H, k), fl: back(s > 0 ? 1 : 0.15), fr: back(s > 0 ? 0.15 : 1) };
    } },
    clasp: { g: 'f', name: '手を組んでうっとり', len: () => 3.4, face: 'happy', fx: [['heart', 0.5, 2.9, 4], ['spark', 0.5, 2.4, 5]], pose(t) {
      const k = on(t, 0.05, 0.45, 2.9, 3.3), s = wave(t, 0.62), up = on(t, 0.5, 0.8, 1.5, 1.9), H = { p: [-0.25, -0.02 + 0.06 * up, 0.44], e: [0.8, -0.8, 0], m: [-1, 0.2, 0], g: 0.5 };
      return { y: 0.035 * up, x: 0.03 * s * k, yp: -8 * s * k, yc: 9 * s * k, sp: 3 * s * k, sc: -4 * s * k, hz: (9 + 4 * s) * k, hx: -6 * k, L: { ...arm(DOWN, H, k), d: SIDE, dk: k }, R: arm(DOWN, { ...H, p: [-0.27, 0.04 + 0.06 * up, 0.42] }, k), fl: [-0.035 * k, 0, 0, 14 - 14 * k, 34 * up], fr: [-0.035 * k, 0.1 * up, -0.17 * up, 14 - 14 * k, 34 * up + 14 * up] };
    } },
    guts: { g: 'm', name: '力強いガッツポーズ', len: (lv) => 2.1 + 0.55 * Math.min(2, lv), face: (t) => (t < 0.6 ? 'focus' : 'happy'), fx: [['spark', 0.62, 1.7, 14]], pose(t, lv) {
      const n = Math.min(2, lv), L = 1.35 + 0.55 * n, k = on(t, 0.05, 0.4, L, L + 0.5), i = clamp(Math.floor((t - 0.45) / 0.55), 0, n - 1), u = t - 0.45 - i * 0.55, pull = u < 0 ? 0 : seq(u, [[0, 0], [0.14, 1], [0.38, 0.86], [0.55, i < n - 1 ? 0 : 0.86]]);
      const hi = { p: [0.2, 0.42, 0.62], e: [0.7, -0.9, 0], m: [-0.4, 0.1, -1], g: 1 }, lo = { p: [0.16, -0.34, 0.42], e: [0.35, -0.5, -1], m: [-0.4, 0.4, -1], g: 1 };
      return { y: (-0.05 - 0.07 * pull) * k, lean: (4 + 13 * pull) * k, hip: 7 * pull * k, yc: (12 - 26 * pull) * k, yp: -6 * pull * k, sc: -4 * pull * k, hx: (-4 + 7 * pull) * k, L: arm(DOWN, { p: [0.4, -0.72, 0.25], e: [1, 0, -0.5], m: [-0.8, 0, 0.2], g: 1 }, k), R: arm(arm(DOWN, hi, k), lo, pull * k), ...OPEN(k, 0.13) };
    } },
    roar: { g: 'm', name: 'おたけび', len: () => 3.2, face: 'happy', fx: [['spark', 0.55, 2.4, 14], ['dust', 0.5, 0.65, 50]], pose(t) {
      const c = on(t, 0.05, 0.35, 0.42, 0.62), k = on(t, 0.42, 0.68, 2.5, 3.05), z = 0.012 * wave(t, 7) * k, tuck = { p: [0.0, -0.3, 0.45], e: [0.8, -0.4, -0.4], m: [-0.6, 0, -0.6], g: 1 }, wide = { p: [0.62, 0.34 + z, 0.16], e: [0.5, -1, -0.15], m: [-0.6, 0, -0.8], g: 1 };
      return { y: -0.09 * c - 0.05 * k, lean: 26 * c - 13 * k, hip: 10 * c - 4 * k, hx: 12 * c - 17 * k, hz: 60 * z * 4, L: { ...arm(arm(DOWN, tuck, c), wide, k), d: [0.8, 0.35, 0.5], dk: Math.max(c, k) }, R: arm(arm(DOWN, tuck, c), wide, k), ...OPEN(Math.max(c, k), 0.14) };
    } },
  },
  anger: {
    stomp: { g: 'm', name: 'じだんだ', len: () => 2.9, face: 'angry', fx: [['mark', 0.2, 2.4, 1.6], ['dust', 0.4, 2.5, 14], ['steam', 0.5, 2.6, 5]], pose(t) {
      const k = on(t, 0.05, 0.3, 2.45, 2.8), s = wave(t, 2.6), a = Math.max(0, s) ** 0.8 * k, b = Math.max(0, -s) ** 0.8 * k, P = (q) => ({ p: [0.32, -0.62 + 0.34 * q, 0.34 + 0.12 * q], e: [1, -0.2, -0.6], m: [-1, 0, 0], g: 1 });
      return { y: -0.045 * k + 0.02 * Math.abs(s) * k, x: 0.04 * (b - a), lean: 17 * k, hip: 8 * k, yc: 12 * s * k, sc: 5 * s * k, hx: 4 * k, hy: 13 * wave(t, 5.2) * k, L: arm(DOWN, P(b), k), R: arm(DOWN, P(a), k), fl: [0.03, 0.24 * a, 0.07 * a, 14, 8 * a], fr: [0.03, 0.24 * b, 0.07 * b, 14, 8 * b] };
    } },
    slam: { g: 'm', name: 'クラブたたき', len: () => 3.2, face: 'angry', fx: [['mark', 0.3, 2.7, 1.5], ['dust', 0.68, 0.78, 90], ['dust', 1.33, 1.43, 90], ['dust', 1.98, 2.08, 90]], pose(t) {
      const c = 0.65, q = t - 0.1, i = Math.floor(q / c), u = q - i * c, k = on(t, 0.05, 0.3, 2.2, 2.6), up = i < 0 ? 0 : i > 2 ? 0 : seq(u, [[0, 0.1], [0.32, 1], [0.42, 1], [0.55, 0], [c, 0.1]]), th = lerp(-25, 118, up) * (Math.PI / 180), G = (o) => ({ p: [o - 0.05 * up, lerp(-0.5, 0.86, up), lerp(0.74, 0.2, up) + 0.9 * up * (1 - up)], e: [1, -0.3, 0.2], m: [-1, 0, 0], g: 1 }), H = (o) => arm(DOWN, G(o), k);
      return { y: (-0.13 * (1 - up) + 0.015 * up) * k, z: -0.05 * k, lean: lerp(34, -12, up) * k, hip: 14 * (1 - up) * k, hx: (6 * (1 - up) + 8 * up) * k, L: { ...H(-0.12), d: [0, Math.sin(th), Math.cos(th)], dk: k }, R: H(-0.16), fl: [0.08 * k, 0, 0.05 * k, 20, 0], fr: [0.08 * k, 0, -0.05 * k, 20, 24 * up * k] };
    } },
    tornado: { g: 'm', name: 'ぐるぐる大あばれ', len: () => 4.2, face: (t) => (t < 2 ? 'angry' : 'cry'), fx: [['mark', 0.1, 1.8, 2], ['dust', 0.4, 2, 26], ['star', 2.1, 3.9, 3]], pose(t) {
      const a = on(t, 0.1, 0.4, 1.75, 2.1), d = on(t, 2.0, 2.3, 3.6, 4.1), s = wave(t, 3.2), w = wave(t, 0.75), out = { p: [0.95, 0.05, 0.1], e: [0, -1, -0.4], m: [0, -1, 0], g: 1 }, loose = { p: [0.42 + 0.1 * w, -0.7, 0.3], e: [0.8, 0, -0.6], m: [-0.6, -0.4, 0.3], g: 0.2 };
      return { yaw: 360 * seq(t, [[0.25, 0], [2.1, 4]]), y: -0.04 * (a + d), x: 0.07 * w * d, z: 0.03 * wave(t, 0.75, 0.25) * d, lean: 8 * a + 9 * wave(t, 0.75, 0.25) * d, sp: 4 * w * d, sc: 12 * w * d + 5 * a, hz: -14 * w * d, hx: 5 * d, L: arm(arm(DOWN, out, a), loose, d), R: arm(arm(DOWN, out, a), loose, d), fl: [0.05 * a + 0.04, 0.09 * Math.max(0, s) * a, 0, 14, 20 * Math.max(0, s) * a], fr: [0.05 * a + 0.04, 0.09 * Math.max(0, -s) * a, 0, 14, 20 * Math.max(0, -s) * a] };
    } },
    huff: { name: 'ぷいっ', len: () => 3.7, face: 'angry', fx: [['mark', 0.2, 3, 1.1], ['steam', 0.3, 3, 4]], pose(t) {
      const k = on(t, 0.05, 0.35, 3.2, 3.6), b = on(t, 0.5, 0.85, 2.75, 3.15), q = on(t, 1.5, 1.8, 2.25, 2.55), tap = Math.max(0, wave(t, 3.2)) * b * (1 - q), st = Math.max(0, Math.sin(Math.PI * clamp((t - 0.5) / 0.35, 0, 1))) + Math.max(0, Math.sin(Math.PI * clamp((t - 2.75) / 0.4, 0, 1)));
      return { yaw: 165 * b, y: 0.012 * k, lean: -7 * k, hx: -13 * k * (1 - q), hy: 62 * q, yc: 16 * q, sc: -4 * k, L: arm(DOWN, { ...HIP, p: [0.42, -0.6, 0.15], m: [-1, 0, 0.2] }, k), R: arm(DOWN, HIP, k), fl: [0.05 * k, 0.05 * st, 0, 12, 0], fr: [0.06 * k, 0.05 * tap, 0.04 * k, 22, -18 * tap] };
    } },
    puff: { g: 'f', name: 'ぷんぷん', len: () => 3, face: 'angry', fx: [['steam', 0.3, 2.5, 4], ['mark', 0.2, 2.3, 1]], pose(t) {
      const k = on(t, 0.05, 0.35, 2.5, 2.95), s = wave(t, 1.45) * k, a = Math.max(0, s), b = Math.max(0, -s), H = { p: [0.27, -0.6, 0.06], e: [1, 0, -0.35], m: [-0.7, -0.2, -0.7], g: 0.9 };
      return { y: 0.008 * k, lean: 9 * k, hx: -12 * k, sc: 4 * s, sp: -3 * s, hz: 8 * s, hy: 5 * s, L: arm(DOWN, { ...H, p: [0.4, -0.6, 0.18], m: [-1, 0, 0.2] }, k), R: arm(DOWN, H, k), fl: [-0.02 * k, 0.05 * a, 0.02 * a, 14 - 12 * k, 14 * a], fr: [-0.02 * k, 0.05 * b, 0.02 * b, 14 - 12 * k, 14 * b] };
    } },
    sulk: { g: 'f', name: 'すねる', len: () => 3.8, face: (t) => (t < 2.6 ? 'angry' : 'sad'), fx: [['steam', 0.4, 1.4, 3]], pose(t) {
      const k = on(t, 0.05, 0.5, 3.2, 3.7), c = wave(t, 0.9), d = wave(t, 0.9, 0.25), peek = on(t, 2.1, 2.4, 2.8, 3.1);
      return { yaw: 48 * k, x: 0.03 * k, sp: 4 * k, sc: -5 * k, lean: 4 * k, hy: (24 - 62 * peek) * k, hx: (12 - 10 * peek) * k, hz: -7 * k, yc: 5 * c * k, L: arm(DOWN, { p: [0.2, -0.93, 0.02], e: [0.7, 0, -0.8], m: [-1, 0, 0.1] }, k), R: arm(DOWN, { p: [-0.08, -0.84, -0.34], e: [0.9, 0, -0.5], m: [-0.2, 0, -1], g: 0.4 }, k), fl: [-0.02 * k, 0, 0, 14 - 8 * k, 0], fr: [(0.0 + 0.045 * c) * k, 0.015 * k, (0.09 + 0.05 * d) * k, 10 - 12 * k, 42 * k] };
    } },
    grit: { g: 'm', name: 'こぶしをにぎりしめる', len: () => 3.2, face: 'angry', fx: [['mark', 0.5, 1.7, 1.3], ['dust', 1.95, 2.05, 50]], pose(t) {
      const k = on(t, 0.05, 0.45, 2.6, 3.1), hit = seq(t, [[1.55, 0], [1.75, -0.25], [1.92, 1], [2.3, 0.85], [2.7, 0.6]]), z = 0.012 * wave(t, 8) * on(t, 0.5, 0.8, 1.4, 1.6), F = { p: [0.05, 0.02 + z, 0.5], e: [0.7, -0.9, 0], m: [-0.5, 0, -1], g: 1 }, D = { p: [0.34, -0.8, 0.28], e: [1, 0, -0.5], m: [-0.9, 0, 0.2], g: 1 };
      return { y: (-0.03 - 0.05 * Math.max(0, hit)) * k, lean: (9 + 11 * hit) * k, hip: 5 * hit * k, yc: (10 - 22 * hit) * k, hx: (17 - 4 * hit) * k, hy: 4 * z * 60 * k, L: arm(DOWN, { p: [0.3, -0.86, 0.2], e: [1, 0, -0.5], m: [-0.9, 0, 0.2], g: 1 }, k), R: arm(arm(DOWN, F, k), D, Math.max(0, hit) * k), ...OPEN(k, 0.1) };
    } },
    sky: { g: 'm', name: '天をあおぐ', len: () => 3.8, face: (t) => (t < 1.2 ? 'angry' : 'sad'), fx: [['steam', 1.9, 2.5, 5]], pose(t) {
      const k = on(t, 0.1, 0.65, 2.3, 2.9), g = on(t, 2.2, 2.7, 3.2, 3.7), b = wave(t, 0.5);
      return { y: -0.015 * k - 0.03 * g, z: -0.02 * k, lean: (-11 - b) * k + 12 * g, hx: -22 * k + 20 * g, hy: 5 * b * k + 12 * wave(t, 1.6) * g, sc: 3 * k, yc: 5 * k, L: arm(DOWN, { p: [0.24, -0.92, 0.12], e: [0.6, 0, -0.8], m: [-1, 0, 0.1] }, k), R: arm(arm(DOWN, { p: [-0.06, 0.44, 0.3], e: [1, -0.2, 0.2], m: [-0.2, -0.2, -1], g: 0.15 }, k), HIP, g), ...OPEN(Math.max(k, g), 0.08) };
    } },
  },
  sad: {
    knees: { g: 'm', name: 'ひざからガックリ', len: () => 4.2, face: 'sad', fx: [['gloom', 0.9, 3.6, 0], ['tear', 1.4, 3.5, 3], ['dust', 0.55, 0.65, 60]], pose(t) {
      const k = on(t, 0.15, 0.62, 3.5, 4.0), f = on(t, 0.7, 1.15, 3.2, 3.6), hit = Math.max(0, wave(t - 1.35, 1.5)) * on(t, 1.35, 1.45, 2.6, 2.8), H = (y) => ({ ...arm(DOWN, { p: [0.1, -0.85, 0.4], e: [1, -0.1, -0.5], m: [-0.3, -1, 0], g: 1 }, f), w: f, at: [0.2, y, 0.5] });
      return { kneel: k, lean: 10 * k + 44 * f - 4 * hit, hip: 34 * f, z: -0.05 * f, hx: 16 * f + 14 * k, hy: 7 * wave(t, 1.1) * f, L: H(0.09), R: H(0.07 + 0.2 * hit) };
    } },
    cry: { g: 'f', name: 'わんわん泣き', len: () => 3.7, face: 'cry', fx: [['tear', 0.3, 3.3, 16]], pose(t) {
      const k = on(t, 0.05, 0.4, 3.1, 3.6), s = wave(t, 1.05), b = wave(t, 3.6), H = { p: [-0.12, 0.2 + 0.03 * b, 0.42], e: [0.9, -0.7, 0.1], m: [-0.2, 0.1, -1], g: 0.85 };
      return { y: (-0.05 + 0.018 * b) * k, x: 0.035 * s * k, lean: (6 + 2 * b) * k, sc: 9 * s * k, sp: -3 * s * k, hx: (-9 + 3 * b) * k, hz: 6 * s * k, L: arm(DOWN, { ...H, p: [0.42, 0.16 + 0.05 * b, 0.45], m: [-0.9, 0, 0.3] }, k), R: arm(DOWN, H, k), fl: [-0.02 * k, 0, 0.02 * k, -10 * k + 14 * (1 - k), 0], fr: [-0.02 * k, 0, 0.02 * k, -10 * k + 14 * (1 - k), 0] };
    } },
    droop: { name: 'とぼとぼ石けり', len: () => 4, face: 'sad', fx: [['gloom', 0.4, 3.4, 0], ['dust', 2.42, 2.5, 60]], pose(t) {
      const k = on(t, 0.05, 0.6, 3.4, 3.9), w = wave(t, 0.55) * k, kick = seq(t, [[1.9, 0], [2.25, -1], [2.45, 1], [2.7, 0.8], [3.1, 0]]), g = Math.abs(kick);
      return { y: -0.045 * k, x: 0.05 * g, z: -0.02 * k, lean: 27 * k - 5 * g, hip: 7 * k, hx: 27 * k, hy: 5 * w, sc: 3 * w, L: arm(DOWN, { p: [0.1, -0.93, 0.25 + 0.05 * w], e: [0.6, 0, -0.8], m: [-1, 0, 0.2] }, k), R: arm(DOWN, { p: [0.05, -0.95, 0.24 - 0.1 * w - 0.15 * kick], e: [0.6, 0, -0.8], m: [-0.8, 0, -0.5], g: 0.15 }, k), fl: [0, 0, 0, 10, 0], fr: [0.01, 0.13 * g, kick > 0 ? 0.3 * kick : 0.2 * kick, 8, kick < 0 ? 30 * g : -16 * g] };
    } },
    fall: { g: 'm', name: 'ばたんきゅー', len: () => 4.7, face: 'cry', fx: [['star', 1.3, 3.6, 3], ['dust', 1.02, 1.14, 110]], pose(t) { // 前へばったり倒れて、起き上がる
      const w = wave(t, 1.1) * (1 - smooth(0.4, 0.75, t)), u = clamp((t - 0.6) / 0.45, 0, 1), d = u * u, back = smooth(3.7, 4.3, t), b = Math.max(0, Math.sin(Math.PI * clamp((t - 1.05) / 0.3, 0, 1))), lie = d * (1 - back), tw = Math.max(0, wave(t, 2.2)) * on(t, 1.6, 1.8, 2.6, 2.9), sit = Math.sin(Math.PI * back), k = smooth(0.45, 0.95, t) * (1 - back), H = arm(DOWN, { p: [0.84, 0.36, 0.1], e: [0.2, -1, -0.1], m: [0, 0.1, 1], g: 0.2 }, k), hl = 74 * smooth(0.3, 1, lie);
      return { pitch: (88 - 6 * b) * lie, ph: 0, pz: 0.05, back: 0.55 * lie, f: 0.115 * lie + 0.05 * b, x: 0.05 * w, sc: 9 * w, hz: 7 * w, hx: -16 * lie, hy: 58 * lie, lean: 3 - 6 * b, hip: 12 * sit, y: -0.05 * sit, L: H, R: { ...H }, fl: [0.04 * lie, -0.1 * lie, 0, 14 * (1 - lie), hl], fr: [0.04 * lie, -0.1 * lie + 0.1 * tw, -0.27 * tw, 14 * (1 - lie), hl] };
    } },
    tears: { g: 'f', name: 'そっと涙をふく', len: () => 4, face: (t) => (t < 3 ? 'sad' : 'smile'), fx: [['tear', 0.6, 2.7, 3.5]], pose(t) {
      const k = on(t, 0.05, 0.6, 3.3, 3.9), w = wave(t, 1.25) * on(t, 0.8, 1.0, 2.4, 2.7), s = wave(t, 0.45), up = on(t, 2.7, 3.0, 3.2, 3.6);
      return { y: -0.02 * k, x: 0.012 * s * k, lean: (7 - 6 * up) * k, sc: 3 * s * k, hx: (7 - 10 * up) * k, hz: (7 + 2 * w) * k, hy: -4 * k, L: arm(DOWN, { p: [0.12, -0.9, 0.26], e: [0.6, 0, -0.8], m: [-1, 0, 0.2] }, k), R: arm(DOWN, { p: [-0.15 + 0.035 * w, 0.24, 0.35], e: [0.7, -0.8, 0.1], m: [-0.2, 0.2, -1], g: 0.45 }, k), ...IN(k) };
    } },
    slump: { g: 'f', name: 'しょんぼり', len: () => 4, face: 'sad', fx: [['gloom', 0.5, 3.3, 0]], pose(t) {
      const k = on(t, 0.05, 0.7, 3.3, 3.9), s = wave(t, 0.5) * k, sigh = on(t, 1.4, 1.8, 1.9, 2.4), H = { p: [-0.2, -0.8, 0.34], e: [0.7, 0, -0.7], m: [-0.7, 0, -0.5], g: 0.3 };
      return { y: -0.03 * k + 0.02 * sigh, lean: (11 - 6 * sigh) * k, hx: (13 - 8 * sigh) * k, hz: 8 * k + 3 * s, sc: 3 * s, yc: 4 * s, L: { ...arm(DOWN, { ...H, p: [-0.12, -0.8, 0.36], m: [-1, 0, 0.1] }, k), d: [0.45, -0.75, 0.45], dk: k }, R: arm(DOWN, H, k), ...IN(k) };
    } },
    bend: { g: 'm', name: 'ひざに手をつく', len: () => 4, face: 'sad', fx: [['gloom', 0.7, 3.2, 0]], pose(t) {
      const k = on(t, 0.1, 0.7, 3.2, 3.9), b = wave(t, 0.7), no = wave(t, 1.3) * on(t, 1.5, 1.8, 2.5, 2.8);
      return { y: (-0.11 + 0.008 * b) * k, z: -0.09 * k, lean: (47 + 2 * b) * k, hip: 27 * k, hx: (18 - 2 * b) * k, hy: 9 * no * k, L: { ...arm(DOWN, { p: [0.12, -0.72, 0.36], e: [1, 0, -0.4], m: [-0.4, -0.6, -0.4], g: 0.2 }, k), d: [0.8, -0.35, 0.55], dk: k }, R: arm(DOWN, { p: [0.1, -0.74, 0.32], e: [1, 0, -0.4], m: [-0.3, -0.7, -0.4], g: 0.2 }, k), ...OPEN(k, 0.1) };
    } },
    scratch: { g: 'm', name: '頭をかく', len: () => 3.7, face: (t) => (t < 2.4 ? 'sad' : 'smile'), fx: [], pose(t) {
      const k = on(t, 0.05, 0.55, 3.0, 3.6), w = wave(t, 3) * on(t, 0.7, 0.9, 2.2, 2.4);
      return { y: -0.012 * k, lean: 7 * k, sc: 5 * k, yc: -5 * k, hx: (14 + 0.8 * w) * k, hz: -9 * k, hy: 7 * k, L: arm(DOWN, { p: [0.22, -0.94, 0.12], e: [0.6, 0, -0.8], m: [-1, 0, 0.1] }, k), R: arm(DOWN, { p: [0.2 + 0.012 * w, 0.58 + 0.02 * w, -0.02], e: [1, 0.2, 0.1], m: [-1, 0, 0.1], g: 0.35 }, k), ...OPEN(k, 0.06) };
    } },
  },
  fun: {
    dance: { name: 'ノリノリダンス', len: () => 4.2, face: 'happy', fx: [['note', 0.2, 3.9, 3.5]], pose(t) {
      const k = on(t, 0.05, 0.3, 3.8, 4.15), s = wave(t, 1.05), b = Math.abs(wave(t, 1.05)), a = 0.5 + 0.5 * s, c = 1 - a, P = (q) => ({ p: [0.45 - 0.1 * q, -0.15 + 0.95 * q, 0.35 - 0.1 * q], e: [1, -0.6, 0], m: [-0.6, 0, 0.8], g: 0.9 });
      return { yaw: 360 * seq(t, [[1.9, 0], [2.75, 1]]), y: (-0.05 + 0.045 * b) * k, x: 0.085 * s * k, yp: 14 * s * k, yc: -12 * s * k, sp: 7 * s * k, sc: -9 * s * k, hz: 9 * s * k, L: arm(DOWN, P(a), k), R: arm(DOWN, P(c), k), fl: [0.05 * k, 0.1 * Math.max(0, -s) * k, 0, 18, 26 * Math.max(0, -s) * k], fr: [0.05 * k, 0.1 * Math.max(0, s) * k, 0, 18, 26 * Math.max(0, s) * k] };
    } },
    wave: { name: '大きく手をふる', len: () => 3.3, face: 'smile', fx: [['heart', 0.5, 2.8, 2.5]], pose(t) {
      const k = on(t, 0.05, 0.4, 2.8, 3.2), s = wave(t, 1.7), j = hop(t, 1.15, 1, 0.12), h = t > 1.15 && t < j.end + 0.4;
      return { ...(h ? j : {}), y: h ? j.y : 0.01 * Math.abs(s) * k, x: 0.03 * s * k, sc: (5 + 5 * s) * k, yc: 6 * s * k, hz: -7 * k, L: arm(DOWN, { ...HIP, p: [0.42, -0.6, 0.25], m: [-1, 0, 0.2] }, k), R: arm(DOWN, { p: [0.3 + 0.42 * s, 0.88 - 0.1 * Math.abs(s), 0.18], e: [1, -0.4, 0.1], m: [0, 0, 1], g: 0 }, k), ...(h ? legs(j, 0, j.up) : { fl: [0, 0, 0, 14, 10 * k], fr: [0, 0, 0, 12, 10 * k] }) };
    } },
    turn: { g: 'f', name: 'くるっとターン', len: () => 3.8, face: 'smile', fx: [['spark', 0.6, 1.9, 10], ['heart', 2.1, 2.9, 3]], pose(t) {
      const a = on(t, 0.3, 0.6, 1.7, 2.0), pre = on(t, 0.05, 0.25, 0.3, 0.5), bow = on(t, 2.05, 2.45, 3.0, 3.5), up = { p: [0.12, 0.86, 0.28], e: [1, -0.1, 0.2], m: [-0.6, -0.3, 0.2], g: 0.1 }, side = { p: [0.8, 0.12, 0.3], e: [0.3, -1, -0.2], m: [-0.2, -0.8, 0.5], g: 0.1 };
      return { yaw: 360 * 2 * (seq(t, [[0.32, 0], [1.95, 1]])), y: -0.07 * pre + 0.045 * a - 0.09 * bow, x: 0.075 * a, yc: -22 * pre, lean: 24 * bow - 4 * a, hip: 14 * bow, hx: 6 * bow, hz: 5 * bow, L: arm(DOWN, side, Math.max(a, bow)), R: arm(arm(DOWN, up, a), { p: [-0.15, -0.35, 0.5], e: [1, -0.3, 0], m: [-0.6, 0.1, -0.8], g: 0.1 }, bow), fl: [-0.045 * a, 0.0, 0, 14 + 10 * a, 38 * a], fr: [0.02 * a - 0.09 * bow, 0.15 * a, -0.12 * a - 0.22 * bow, 14 + 6 * a, 48 * a + 42 * bow] };
    } },
    guitar: { g: 'm', name: 'クラブでギター', len: () => 4.2, face: (t) => (t % 1.6 < 1.1 ? 'happy' : 'smile'), fx: [['note', 0.4, 3.9, 5]], pose(t) {
      const k = on(t, 0.05, 0.4, 3.7, 4.1), b = wave(t, 2.1), s = wave(t, 4.2), big = on(t, 2.7, 2.9, 3.1, 3.4);
      return { y: (-0.07 + 0.018 * b) * k, lean: (-9 + 5 * b) * k, hip: -4 * k, yc: 10 * k, sc: 6 * k, hx: (8 + 15 * b) * k, hz: 6 * k, L: { ...arm(DOWN, { p: [0.42 + 0.05 * wave(t, 0.8), -0.18, 0.56], e: [0.5, -1, -0.2], m: [-0.4, 0.6, -0.5] }, k), d: [-0.93, -0.3, 0.12], dk: k }, R: arm(DOWN, { p: [0.12 + 0.25 * big, -0.52 + 0.1 * s * (1 - big) + 1.35 * big, 0.5 - 0.25 * big], e: [1, -0.1, -0.2], m: [-0.4, 0, -0.9], g: 0.7 }, k), fl: [0.1 * k, 0, 0.03 * k, 24, 0], fr: [0.12 * k, 0, -0.03 * k, 26, 16 * (0.5 + 0.5 * b) * k] };
    } },
    skip: { g: 'f', name: 'るんるんステップ', len: () => 3.8, face: 'happy', fx: [['note', 0.2, 3.4, 3.5], ['heart', 0.8, 3, 1.5]], pose(t) {
      const k = on(t, 0.05, 0.35, 3.3, 3.75), s = wave(t, 0.95) * k, b = Math.abs(wave(t, 0.95)), a = Math.max(0, s), c = Math.max(0, -s), W = (q) => ({ ...PET, p: [0.46 + 0.1 * q, -0.68 + 0.12 * q, 0.1] });
      return { y: (0.004 + 0.022 * b) * k, x: 0.06 * s, yp: 7 * s, yc: -6 * s, sp: 4 * s, sc: -7 * s, hz: 9 * s, hx: -4 * k, L: { ...arm(DOWN, W(a), k), d: [0.5, -0.75, 0.45], dk: k }, R: arm(DOWN, W(c), k), fl: [-0.03 * k, 0.17 * c, -0.2 * c, 14 - 10 * k, 10 * k + 52 * c], fr: [-0.03 * k, 0.17 * a, -0.2 * a, 14 - 10 * k, 10 * k + 52 * a] };
    } },
    hello: { g: 'f', name: '顔のよこで手をふる', len: () => 3.2, face: 'smile', fx: [['heart', 0.5, 2.6, 2.5]], pose(t) {
      const k = on(t, 0.05, 0.45, 2.7, 3.15), s = wave(t, 2.1) * on(t, 0.4, 0.6, 2.4, 2.7), l = on(t, 0.9, 1.25, 2.2, 2.6);
      return { x: 0.045 * l, y: 0.006 * k, yc: 7 * k, sp: 4 * k, sc: -7 * k, hz: (10 + 1.5 * s) * k, hx: -3 * k, L: arm(DOWN, { ...DOWN, p: [0.26, -0.9, 0.16] }, k), R: arm(DOWN, { p: [0.2 + 0.07 * s, 0.24, 0.42], e: [0.5, -1, 0], m: [-0.1 + 0.2 * s, 0, 1], g: 0 }, k), fl: [-0.03 * k, 0, 0, 14 - 6 * k, 0], fr: [-0.03 * k, 0.18 * l, -0.22 * l, 14 - 12 * k, 56 * l] };
    } },
    kiss: { g: 'f', name: '投げキッス', len: () => 3.1, face: (t) => (t < 1.1 ? 'smile' : 'happy'), fx: [['heart', 1.05, 2.3, 9]], pose(t) {
      const k = on(t, 0.05, 0.5, 2.55, 3.0), o = smooth(0.95, 1.35, t), H = { p: [-0.24, 0.2, 0.36], e: [0.8, -0.8, 0], m: [-0.1, 0, -1], g: 0.05 }, out = { p: [0.42, 0.14, 0.78], e: [0.5, -1, 0], m: [-0.1, 0.9, 0.1], g: 0 };
      return { x: 0.03 * k, yp: 6 * k, yc: (-9 + 18 * o) * k, sp: 4 * k, sc: (-6 + 2 * o) * k, lean: (-2 + 5 * o) * k, hz: (4 + 6 * o) * k, hx: -3 * o * k, L: arm(DOWN, { ...HIP, p: [0.42, -0.6, 0.2], m: [-1, 0, 0.2] }, k), R: arm(DOWN, arm(H, out, o), k), fl: [-0.02 * k, 0, 0.02 * k, 14 - 4 * k, 0], fr: [-0.05 * k, 0, -0.03 * k, 14, 24 * k] };
    } },
    carry: { g: 'm', name: 'クラブをかつぐ', len: () => 4, face: 'smile', fx: [['spark', 0.75, 1.3, 14]], pose(t) {
      const k = on(t, 0.1, 0.65, 3.3, 3.9), n = Math.max(0, Math.sin(Math.PI * clamp((t - 1.5) / 0.5, 0, 1))), b = wave(t, 0.4);
      return { x: -0.03 * k, y: -0.008 * k, lean: -5 * k, yp: -5 * k, yc: 11 * k, sp: -2 * k, sc: 3 * k + b * k, hy: -9 * k, hx: (-4 + 13 * n) * k, L: { ...arm(DOWN, { p: [0.2, -0.24, 0.4], e: [0.7, -1, -0.1], m: [-1, 0, -0.1], g: 1 }, k), d: [0.2, 0.42, -0.88], dk: k }, R: arm(DOWN, HIP, k), ...OPEN(k, 0.09) };
    } },
    fist: { g: 'm', name: 'こぶしをつき出す', len: () => 3, face: 'smile', fx: [['spark', 0.72, 1.3, 16]], pose(t) {
      const k = on(t, 0.05, 0.35, 2.4, 2.9), o = seq(t, [[0.4, 0], [0.62, 1.06], [0.75, 1], [2.4, 1]]), W = { p: [0.2, -0.36, 0.0], e: [0.4, -0.3, -1], m: [-1, 0.2, 0], g: 1 }, F = { p: [0.02, -0.02, 0.95], e: [0.7, -0.7, 0], m: [-1, 0, 0], g: 1 };
      return { y: -0.035 * k, lean: (2 + 5 * o) * k, yc: (-14 + 30 * o) * k, yp: 7 * o * k, hy: -10 * o * k, hx: (3 + 6 * Math.max(0, Math.sin(Math.PI * clamp((t - 1.3) / 0.45, 0, 1)))) * k, L: arm(DOWN, { ...HIP, p: [0.44, -0.6, 0.12], m: [-1, 0, 0.2] }, k), R: arm(arm(DOWN, W, k), F, o * k), ...OPEN(k, 0.11) };
    } },
  },
};
// しぐさ: 最初の画面などで、立っている間にときどき見せる小さな動き
export const GESTURES = {
  f: {
    hair: { name: '髪をさわる', len: () => 3.2, face: 'smile', fx: [], pose(t) {
      const k = on(t, 0.05, 0.6, 2.4, 3.1), d = smooth(1.1, 1.9, t);
      return { x: 0.02 * k, yc: 6 * k, sp: 3 * k, sc: -6 * k, hz: (9 - 3 * d) * k, hy: -8 * k, hx: 3 * k, L: arm(DOWN, { ...DOWN, p: [0.26, -0.9, 0.16] }, k), R: arm(DOWN, { p: [0.04 + 0.2 * d, 0.36 - 0.26 * d, 0.2 - 0.02 * d], e: [1, -0.4, 0.2], m: [-1, 0, -0.2], g: 0.1 }, k), ...IN(0.6 * k), fr: [-0.03 * k, 0, 0.05 * k, 12, 22 * k] };
    } },
    sway: { name: '手をうしろで組む', len: () => 4, face: 'smile', fx: [], pose(t) {
      const k = on(t, 0.05, 0.7, 3.2, 3.9), s = wave(t, 0.42) * k;
      return { x: 0.03 * s, y: 0.01 * Math.abs(s), yp: 5 * s, yc: 9 * s, lean: -2 * k, hz: 8 * s, hx: -4 * k, L: arm(DOWN, { ...DOWN, p: [0.24, -0.92, 0.1] }, k), R: arm(DOWN, { p: [-0.1, -0.84, -0.34], e: [0.9, 0, -0.5], m: [-0.2, 0, -1], g: 0.4 }, k), ...IN(0.7 * k) };
    } },
  },
  m: {
    neck: { name: '肩を回す', len: () => 3.4, face: 'smile', fx: [], pose(t) {
      const k = on(t, 0.05, 0.5, 2.8, 3.3), a = 6.283 * 1.5 * smooth(0.4, 2.6, t);
      return { yc: 5 * Math.sin(a) * k, sc: 4 * Math.cos(a) * k, hz: 9 * Math.sin(a) * k, hx: 3 * k, L: arm(DOWN, { p: [0.3, -0.9, 0.12], e: [0.6, 0, -0.8], m: [-1, 0, 0.1] }, k), R: arm(DOWN, { p: [0.05, 0.12, 0.24], e: [0.9, -0.5 + 0.6 * Math.sin(a), 0.3 + 0.5 * Math.cos(a)], m: [0, -1, -0.3], g: 0.4 }, k), ...OPEN(k, 0.07) };
    } },
    look: { name: 'コースを見わたす', len: () => 3.8, face: 'focus', fx: [], pose(t) {
      const k = on(t, 0.05, 0.6, 3.0, 3.7), s = seq(t, [[0.7, 0], [1.4, 1], [2.0, 1], [2.8, -1]]);
      return { yc: 12 * s * k, hy: 18 * s * k, lean: 2 * k, hx: -3 * k, L: arm(DOWN, { ...DOWN, p: [0.28, -0.9, 0.12] }, k), R: arm(DOWN, { p: [-0.08, 0.42, 0.34], e: [1, -0.2, 0.2], m: [-0.1, -1, 0.1], g: 0 }, k), ...OPEN(k, 0.08) };
    } },
  },
};
export const sexOf = (gender) => (gender === 'male' ? 'm' : 'f');
export const canAct = (kind, id, gender) => Object.hasOwn(ACTS[kind], id) && (!ACTS[kind][id].g || ACTS[kind][id].g === sexOf(gender));
// 性格: 4 つまとめて選ぶ（男女で別）
export const NATURES = {
  f: { 元気: { joy: 'clap', anger: 'puff', sad: 'cry', fun: 'skip' }, おちゃめ: { joy: 'spin', anger: 'sulk', sad: 'tears', fun: 'hello' }, おしとやか: { joy: 'clasp', anger: 'sulk', sad: 'slump', fun: 'turn' }, おねえさん: { joy: 'clasp', anger: 'huff', sad: 'tears', fun: 'kiss' }, スポーティ: { joy: 'banzai', anger: 'puff', sad: 'slump', fun: 'dance' } },
  m: { クール: { joy: 'hero', anger: 'sky', sad: 'scratch', fun: 'carry' }, 熱血: { joy: 'roar', anger: 'grit', sad: 'knees', fun: 'fist' }, アスリート: { joy: 'flip', anger: 'slam', sad: 'bend', fun: 'fist' }, さわやか: { joy: 'guts', anger: 'sky', sad: 'scratch', fun: 'wave' }, おちゃめ: { joy: 'banzai', anger: 'tornado', sad: 'fall', fun: 'guitar' } },
};
export const actsOf = (gender) => ({ ...(gender === 'male' ? { ...NATURES.m.クール, joy: 'guts' } : NATURES.f.元気), ...(gender === 'male' ? {} : { sad: 'tears' }) });
// 外から来たデータは、知っている名前だけを拾う。男女で分ける前に選んだ、もう一方の動きは、初めの動きに替える
export const cleanActs = (a, gender) => { const o = actsOf(gender); for (const k in ACTS) if (typeof a?.[k] === 'string' && canAct(k, a[k], gender)) o[k] = a[k]; return o; };
