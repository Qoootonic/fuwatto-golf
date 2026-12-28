// 骨の無い人型モデルに骨を入れる。
//  1. read()   … 向きと大きさをそろえ、全部の頂点を集める
//  2. guess()  … 関節の位置をおおまかに推測する（画面で直せる）
//  3. autoRig()… 関節の位置から骨を作り、頂点ごとに「どの骨にどれだけ付いていくか」を決める
import * as THREE from 'three';
import { clamp } from './math.js';
import { straighten, footOf } from './freerig.js';
export const JOINTS = { chin: 'あご', neck: '首のつけ根', shoulder: '肩', elbow: 'ひじ', wrist: '手首', hip: '脚のつけ根', knee: 'ひざ', ankle: '足首' };
export const CENTER = ['chin', 'neck', 'tail'];
// 体の形。human=人 / stand=二本足で立つ動物・着ぐるみ・二頭身 / four=四本足の動物（入れると、立ち上がってクラブを振る）
export const BODY = { human: '人', stand: '立つ動物・二頭身', four: '四本足の動物' };
export const jointName = (k, body) => (k === 'tail' ? 'しっぽの先' : body !== 'four' ? JOINTS[k] : { chin: 'あご', neck: '首のつけ根', shoulder: '前足のつけ根', elbow: '前足のひじ', wrist: '前足の先', hip: '後ろ足のつけ根', knee: '後ろ足のひざ', ankle: '後ろ足の足首' }[k]);

export function read(scene, { height = 1.65, yaw = 0, pitch = 0, body = 'human' } = {}) {
  scene.updateMatrixWorld(true); const list = [], v = new THREE.Vector3(), turn = new THREE.Matrix4().makeRotationY((yaw * Math.PI) / 180).multiply(new THREE.Matrix4().makeRotationX((pitch * Math.PI) / 180));
  scene.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; const n = o.geometry.attributes.position.count, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(turn); v.toArray(P, i * 3); } list.push({ o, P, n, I: o.geometry.index ? o.geometry.index.array : null }); });
  if (!list.length) throw new Error('形（メッシュ）が入っていません');
  const mn = [9e9, 9e9, 9e9], mx = [-9e9, -9e9, -9e9]; for (const { P } of list) for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < mn[k]) mn[k] = P[i]; if (P[i] > mx[k]) mx[k] = P[i]; }
  const H = mx[1] - mn[1]; if (!(H > 0)) throw new Error('大きさを測れません'); if (body === 'four') height *= H / (0.5 * H + 0.75 * (mx[2] - mn[2])); /* 立ち上がったときに、決めた身長になる */ const s = height / H, cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2; for (const { P } of list) for (let i = 0; i < P.length; i += 3) { P[i] = (P[i] - cx) * s; P[i + 1] = (P[i + 1] - mn[1]) * s; P[i + 2] = (P[i + 2] - cz) * s; }
  const toModel = (p) => p.applyMatrix4(turn).set((p.x - cx) * s, (p.y - mn[1]) * s, (p.z - cz) * s);
  return { list, H: height, body, toModel, deep: 2 * Math.max(mx[2] - cz, cz - mn[2]) * s, tris: list.reduce((a, m) => a + (m.I ? m.I.length : m.n) / 3, 0), thin: (mx[1] - mn[1]) < 0.8 * Math.max(mx[0] - mn[0], mx[2] - mn[2]), upZ: mx[2] - mn[2] > 1.4 * H };
}
export const each = (m, f) => { for (const { P } of m.list) for (let i = 0; i < P.length; i += 3) f(P[i], P[i + 1], P[i + 2]); };
// 正面から見た (x,y) のまわりの厚みの真ん中
export function depth(m, x, y, r) { let a = 9, b = -9; for (let q = r; q < r * 5 && b < a; q *= 1.6) each(m, (X, Y, Z) => { if (Math.abs(X - x) < q && Math.abs(Y - y) < q) { if (Z < a) a = Z; if (Z > b) b = Z; } }); return b < a ? 0 : (a + b) / 2; }
export function guess(m) {
  if (m.body === 'stand') return guessStand(m); if (m.body === 'four') return guessFour(m);
  const H = m.H, J = { L: {}, R: {} }, W = (y0, y1, lim) => { let a = 0; each(m, (x, y) => { if (y > y0 && y < y1 && Math.abs(x) < lim && Math.abs(x) > a) a = Math.abs(x); }); return a; };
  // 首: 頭と肩の間でいちばん細い所。髪で隠れているときは標準の比率を使う
  let ny = 0.835 * H, best = 9; const bin = H / 120; for (let y = 0.74 * H; y < 0.9 * H; y += bin) { const w = W(y, y + bin * 1.5, 0.2 * H); if (w > 0.012 * H && w < best) { best = w; ny = y; } } if (best > 0.05 * H) ny = 0.835 * H;
  const chin = Math.min(ny + 0.03 * H, 0.9 * H);
  // 肩: 腕を下げた形なら、肩の輪郭の幅から腕の太さの半分を引く。腕を横に伸ばした形なら標準の比率
  for (const [S, sg] of [['L', 1], ['R', -1]]) {
    // 手先: 横にいちばん遠い点のまわり
    let tx = 0; each(m, (x, y) => { if (y > 0.3 * H && y < 0.9 * H && x * sg > tx) tx = x * sg; }); let sy = 0, n = 0, my = 9; each(m, (x, y) => { if (y > 0.3 * H && y < 0.9 * H && x * sg > tx - 0.03 * H) { sy += y; n++; if (y < my) my = y; } }); const ty = n ? (my < 0.62 * H ? my : sy / n) : 0.45 * H;
    const sw = W(ny - 0.055 * H, ny - 0.045 * H, 0.3 * H), sh = [Math.min(sw < 0.16 * H ? clamp(sw - 0.032 * H, 0.072 * H, 0.105 * H) : 0.088 * H, tx * 0.5), ny - 0.035 * H], d = [tx - sh[0], ty - sh[1]], l = Math.hypot(...d) || 1, wr = Math.max(0.4, 1 - (0.095 * H) / l), at = (k) => [sg * (sh[0] + d[0] * k), sh[1] + d[1] * k];
    let fx = 0, fn = 0; each(m, (x, y) => { if (y < 0.05 * H && x * sg > 0) { fx += x * sg; fn++; } }); const ax = fn ? clamp(fx / fn, 0.025 * H, 0.16 * H) : 0.05 * H, hx = clamp(ax * 0.8, 0.035 * H, 0.06 * H);
    Object.assign(J[S], { chin: [0, chin], neck: [0, ny - 0.012 * H], shoulder: at(0), elbow: at(wr * 0.52), wrist: at(wr), hip: [sg * hx, 0.505 * H], knee: [sg * (hx + (ax - hx) * 0.5), 0.28 * H], ankle: [sg * ax, 0.05 * H] });
  }
  for (const S of ['L', 'R']) for (const k in J[S]) J[S][k].push(depth(m, J[S][k][0], J[S][k][1], 0.022 * H)); return J;
}

// 二本足の動物: 頭が大きく脚が短いので、比率でなく形から測る
const span = (m, y0, y1, ok = () => true) => { let a = 9, b = -9, z0 = 9, z1 = -9, n = 0; each(m, (x, y, z) => { if (y < y0 || y > y1 || !ok(x, y, z)) return; n++; if (x < a) a = x; if (x > b) b = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }); return { a, b, z0, z1, n, w: n ? b - a : 0 }; };
function tailTip(m, y0, y1, back) { let t = null; each(m, (x, y, z) => { if (y > y0 && y < y1 && Math.abs(x) < 0.12 * m.H && z < back && (!t || z < t[2])) t = [0, y, z]; }); return t; }
function guessStand(m) {
  const H = m.H, J = { L: {}, R: {} }; let crotch = 0.2 * H; for (let y = 0.05 * H; y < 0.55 * H; y += H / 80) if (span(m, y, y + H / 60, (x) => Math.abs(x) < 0.012 * H).n) { crotch = y; break; } crotch = clamp(crotch, 0.1 * H, 0.5 * H); // 脚の間が埋まる高さ
  // 首: 体の幅（腕を除く）がいちばんくびれる所
  let ny = 0.6 * H, best = 9; for (let y = Math.max(crotch + 0.18 * H, 0.42 * H); y < 0.84 * H; y += H / 100) { const r = span(m, y, y + H / 60, (x) => Math.abs(x) < 0.17 * H), d = r.z1 - r.z0, w = (r.w + d) * (1 + Math.abs(y / H - 0.64) * 0.6); if (r.n > 3 && w < best) { best = w; ny = y; } }
  const nr = span(m, ny - 0.01 * H, ny + 0.02 * H, (x) => Math.abs(x) < 0.17 * H), nz = (nr.z0 + nr.z1) / 2, tr = span(m, (crotch + ny) / 2 - 0.03 * H, (crotch + ny) / 2 + 0.03 * H, (x) => Math.abs(x) < 0.2 * H);
  for (const [S, sg] of [['L', 1], ['R', -1]]) {
    let tip = null; each(m, (x, y, z) => { if (y > crotch * 0.8 && y < ny + 0.03 * H && x * sg > 0) { const d = Math.hypot(x, (ny - 0.05 * H - y) * 0.7); if (!tip || d > tip[3]) tip = [x, y, z, d]; } }); tip ??= [sg * 0.25 * H, ny - 0.25 * H, 0, 0];
    const sx = clamp(Math.min(Math.abs(tip[0]) * 0.5, 0.13 * H), 0.05 * H, 0.15 * H), sh = [sg * sx, ny - 0.055 * H], d = [tip[0] - sh[0], tip[1] - sh[1]], at = (k) => [sh[0] + d[0] * k, sh[1] + d[1] * k]; let fx = 0, fn = 0; each(m, (x, y) => { if (y < 0.06 * H && x * sg > 0) { fx += x * sg; fn++; } }); const ax = fn ? clamp(fx / fn, 0.03 * H, 0.2 * H) : 0.08 * H, hy = crotch + 0.05 * H, ay = Math.min(0.06 * H, crotch * 0.4);
    Object.assign(J[S], { chin: [0, ny + 0.025 * H], neck: [0, ny - 0.01 * H], shoulder: at(0), elbow: at(0.45), wrist: at(0.8), hip: [sg * ax * 0.85, hy], knee: [sg * ax * 0.95, (hy + ay) / 2], ankle: [sg * ax, ay] });
  }
  for (const S of ['L', 'R']) for (const k in J[S]) J[S][k].push(k === 'chin' || k === 'neck' ? nz : depth(m, J[S][k][0], J[S][k][1], 0.022 * H)); const t = tailTip(m, crotch * 0.4, ny * 0.85, tr.z0 - 0.045 * H); if (t) J.L.tail = J.R.tail = t; return J;
}
// 四本足の動物: +Z を向いて立つ。前足・後ろ足は、地面に着いている 4 つのかたまりから
function guessFour(m) {
  const H = m.H, J = { L: {}, R: {} }, gr = span(m, 0, 0.12 * H), zm = (gr.z0 + gr.z1) / 2, foot = (sg, f) => { let x = 0, z = 0, n = 0; each(m, (X, Y, Z) => { if (Y < 0.12 * H && X * sg > 0 && (f ? Z > zm : Z <= zm)) { x += X; z += Z; n++; } }); return n ? [x / n, z / n] : [sg * 0.08 * H, f ? gr.z1 : gr.z0]; };
  // 腹の高さ: 前足と後ろ足の間で、いちばん低い所
  let belly = 9, back = -9; each(m, (x, y, z) => { if (Math.abs(z - zm) < 0.06 * H && Math.abs(x) < 0.05 * H) { if (y < belly) belly = y; if (y > back) back = y; } }); if (belly > back) { belly = 0.4 * H; back = 0.7 * H; } const by = (belly + back) / 2, th = back - belly;
  let hz = -9; each(m, (x, y, z) => { if (y > back - 0.02 * H && z > hz) hz = z; }); const F = foot(1, 1), B = foot(1, 0), fz = F[1], head = [0, 0, 0]; let n = 0; each(m, (x, y, z) => { if (z > fz + 0.02 * H && y > by) { head[1] += y; head[2] += z; n++; } }); if (n) { head[1] /= n; head[2] /= n; } else { head[1] = 0.85 * H; head[2] = fz + 0.2 * H; }
  const nk = [0, back - th * 0.25, fz + th * 0.12], ch = [0, nk[1] + (head[1] - nk[1]) * 0.55, nk[2] + (head[2] - nk[2]) * 0.55];
  for (const [S, sg] of [['L', 1], ['R', -1]]) { const f = foot(sg, 1), b = foot(sg, 0), sy = by - th * 0.12, hy = by; Object.assign(J[S], { chin: [...ch], neck: [...nk], shoulder: [f[0] * 0.95, sy, f[1]], elbow: [f[0], sy * 0.55, f[1] - 0.02 * H], wrist: [f[0], sy * 0.17, f[1]], hip: [b[0] * 0.9, hy, b[1] + 0.02 * H], knee: [b[0], hy * 0.55, b[1] + 0.03 * H], ankle: [b[0], 0.07 * H, b[1] - 0.02 * H] }); }
  const t = tailTip(m, 0.2 * H, 1.1 * H, B[1] - th * 0.55); if (t) J.L.tail = J.R.tail = t; return J;
}
// もとから入っている骨の位置を、目印の初めの位置にする（bones: 標準名 → 骨）
export function fromBones(m, bones, free) {
  const g = (b) => m.toModel(bones[b].getWorldPosition(new THREE.Vector3())), J = { L: {}, R: {} }, hd = g('head'), nk = bones.neck ? g('neck') : hd.clone().lerp(g('hips'), 0.12), c = (v) => [free ? v.x : 0, v.y, v.z];
  for (const [S, s] of [['L', 'left'], ['R', 'right']]) { Object.assign(J[S], { chin: c(nk.clone().lerp(hd, 1.25)), neck: c(nk) }); for (const [k, b] of [['shoulder', 'UpperArm'], ['elbow', 'LowerArm'], ['wrist', 'Hand'], ['hip', 'UpperLeg'], ['knee', 'LowerLeg'], ['ankle', 'Foot']]) J[S][k] = g(s + b).toArray(); }
  if (J.L.shoulder[0] < J.R.shoulder[0]) return null; return J; // 後ろ向きなら、向きを直してから推測する
}

// 手の向きを頂点の広がりから測り、4 本の指の関節を標準の比率で置く。にぎった手や、点の少ない手は指なしのまま
const FG = [['Index', 0.082, 0.026, [0.036, 0.022, 0.021]], ['Middle', 0.085, 0.0075, [0.04, 0.025, 0.022]], ['Ring', 0.082, -0.011, [0.036, 0.023, 0.021]], ['Little', 0.075, -0.028, [0.028, 0.018, 0.019]]], GN = ['Proximal', 'Intermediate', 'Distal'];
function handFrame(m, elbow, wrist, sg) {
  const H = m.H, a = wrist.clone().sub(elbow).normalize(), v = new THREE.Vector3(), pts = []; let ext = 0;
  each(m, (x, y, z) => { v.set(x, y, z).sub(wrist); const u = v.dot(a); if (u < 0 || u > 0.15 * H || v.lengthSq() - u * u > (0.05 * H) ** 2) return; pts.push(v.clone()); if (u > ext) ext = u; });
  if (pts.length < 40 || ext < 0.075 * H) return null;
  const c = new THREE.Vector3(); let n = 0; for (const q of pts) if (q.dot(a) > ext * 0.5) { c.add(q); n++; } if (n < 12) return null; c.divideScalar(n); a.copy(c).normalize();
  // 手のひらの面: 指先側の点が、手の軸のまわりでいちばん広がっている向き
  const e1 = new THREE.Vector3(0, 0, 1).addScaledVector(a, -a.z).normalize(), e2 = a.clone().cross(e1); let A = 0, B = 0, C = 0; for (const q of pts) if (q.dot(a) > ext * 0.5) { v.copy(q).sub(c); const x = v.dot(e1), y = v.dot(e2); A += x * x; B += x * y; C += y * y; }
  const t = 0.5 * Math.atan2(2 * B, A - C), l = e1.multiplyScalar(Math.cos(t)).addScaledVector(e2, Math.sin(t)); if (Math.abs(l.z) > 0.35 ? l.z < 0 : l.y < 0) l.negate(); // 親指は前か上にある
  let far = 0; for (const q of pts) far = Math.max(far, q.dot(a)); return { a, l, s: clamp(far, 0.08 * H, 0.125 * H) / 0.17, o: wrist.clone().addScaledVector(l, c.dot(l)) };
}
function fingerSplit(f, x, y, z, out, w, base) { // 手の重みを指の関節へ分ける
  const dx = x - f.o.x, dy = y - f.o.y, dz = z - f.o.z, u = (dx * f.a.x + dy * f.a.y + dz * f.a.z) / f.s, v = (dx * f.l.x + dy * f.l.y + dz * f.l.z) / f.s;
  if (u < 0.066 || (v > 0.043 && u < 0.105)) { out.push([w, base]); return; }
  let i = 0; while (i < 2 && v < (FG[i][2] + FG[i + 1][2]) / 2) i++; if (i === 2 && v < (FG[2][2] + FG[3][2]) / 2) i = 3;
  const g = FG[i], j = [g[1], g[1] + g[3][0], g[1] + g[3][0] + g[3][1]], e = 0.009, h = j.map((q) => clamp((u - q + e) / (2 * e), 0, 1)), k = f.id + i * 3;
  for (const [q, b] of [[1 - h[0], base], [h[0] - h[1], k], [h[1] - h[2], k + 1], [h[2], k + 2]]) if (q > 0.004) out.push([w * q, b]);
}

export function autoRig(scene, { height = 1.65, yaw = 0, pitch = 0, body = 'human', joints: J, asym = false }) {
  const m = read(scene, { height, yaw, pitch, body }), beast = body !== 'human', four = body === 'four', free = !!asym, /* 左右ちがう形 */ H = m.H, V = (a) => new THREE.Vector3(...a), L = J.L, R = J.R;
  // ── 骨 ──
  const mid = (a, b, t) => a.clone().lerp(b, t), hipC = mid(V(L.hip), V(R.hip), 0.5), neck = V(L.neck), chin = V(L.chin), P = {}; hipC.y += 0.02 * H; if (!free) hipC.x = neck.x = chin.x = 0;
  P.hips = hipC; P.spine = mid(hipC, neck, 0.17); P.chest = mid(hipC, neck, 0.42); P.upperChest = mid(hipC, neck, 0.68); P.neck = neck; P.head = mid(neck, chin, 0.8); P.head.z = four ? P.head.z : (neck.z + chin.z) / 2; if (four) { hipC.y -= 0.02 * H; for (const [k, t] of [['spine', 0.17], ['chest', 0.42], ['upperChest', 0.68]]) P[k] = mid(hipC, neck, t); }
  const roll = free ? new THREE.Vector3(chin.x - neck.x, Math.max(0.01 * H, chin.y - neck.y), 0).normalize() : null, sole = free && !four ? { left: footOf(m, V(L.ankle), H, each, V(R.ankle)), right: footOf(m, V(R.ankle), H, each, V(L.ankle)) } : null, toe = {}; for (const [S, j, sg] of [['left', L, 1], ['right', R, -1]]) {
    const s = V(j.shoulder), a = V(j.ankle); P[S + 'Shoulder'] = free ? mid(neck.clone().addScaledVector(neck.clone().sub(hipC).normalize(), -0.03 * H), s, 0.25) : new THREE.Vector3(s.x * 0.25, s.y + 0.004 * H, neck.z * 0.5 + s.z * 0.5); P[S + 'UpperArm'] = s; P[S + 'LowerArm'] = V(j.elbow); P[S + 'Hand'] = V(j.wrist); P[S + 'UpperLeg'] = V(j.hip); P[S + 'LowerLeg'] = V(j.knee); P[S + 'Foot'] = a; if (sole) { P[S + 'Toes'] = sole[S].toes; toe[S] = sole[S].tip; continue; }
    let z0 = 9, z1 = -9, x1 = 0, n = 0; each(m, (x, y, z) => { if (y < a.y && Math.abs(x - a.x) < (beast ? 0.09 : 0.05) * H && (!four || Math.abs(z - a.z) < 0.13 * H)) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); x1 += x; n++; } }); if (z1 < z0) { z0 = a.z - 0.05 * H; z1 = a.z + 0.09 * H; } P[S + 'Toes'] = new THREE.Vector3(n ? a.x * 0.6 + (x1 / n) * 0.4 : a.x, Math.min(a.y * 0.35, 0.016 * H), z1 - (z1 - z0) * 0.3); toe[S] = new THREE.Vector3(P[S + 'Toes'].x, P[S + 'Toes'].y, z1);
  }
  const PAR = { hips: null, spine: 'hips', chest: 'spine', upperChest: 'chest', neck: 'upperChest', head: 'neck' }; for (const S of ['left', 'right']) Object.assign(PAR, { [S + 'Shoulder']: 'upperChest', [S + 'UpperArm']: S + 'Shoulder', [S + 'LowerArm']: S + 'UpperArm', [S + 'Hand']: S + 'LowerArm', [S + 'UpperLeg']: 'hips', [S + 'LowerLeg']: S + 'UpperLeg', [S + 'Foot']: S + 'LowerLeg', [S + 'Toes']: S + 'Foot' });
  const tail = J.L.tail ? V(J.L.tail) : null; if (tail) { const r0 = P.hips.clone(); r0.z = (P.hips.z + tail.z) / 2; if (four) r0.copy(mid(P.hips, tail, 0.35)); for (let i = 1; i < 4; i++) { P['tail.' + i] = mid(r0, tail, (i - 1) / 3); PAR['tail.' + i] = i > 1 ? 'tail.' + (i - 1) : 'hips'; } }
  const nb = Object.keys(PAR).length, HF = {}; for (const [S, sg] of [['left', 1], ['right', -1]]) { if (beast) break; const f = handFrame(m, P[S + 'LowerArm'], P[S + 'Hand'], sg); if (!f) continue; HF[S] = f; f.id = Object.keys(PAR).length; for (const [n, x, z, sl] of FG) { let u = x; GN.forEach((g, i) => { const b = S + n + g; P[b] = f.o.clone().addScaledVector(f.a, u * f.s).addScaledVector(f.l, z * f.s); PAR[b] = i ? S + n + GN[i - 1] : S + 'Hand'; u += sl[i]; }); } }
  const names = Object.keys(PAR), id = Object.fromEntries(names.map((n, i) => [n, i])), B = {}, out = new THREE.Group(); let skel; const build = () => { for (const n of names) { const b = (B[n] = new THREE.Bone()); b.name = n; b.position.copy(P[n]); if (PAR[n]) { b.position.sub(P[PAR[n]]); B[PAR[n]].add(b); } else out.add(b); } out.updateMatrixWorld(true); skel = new THREE.Skeleton(names.map((n) => B[n])); };
  // ── 重み: 骨の太さで割った距離がいちばん近い骨 → 表面に沿ってなじませる ──
  const up = free ? roll.clone().multiplyScalar(0.12 * H) : new THREE.Vector3(0, 0.12 * H, 0), tip = (S) => P[S + 'Hand'].clone().add(P[S + 'Hand'].clone().sub(P[S + 'LowerArm']).setLength(0.1 * H)), seg = [
    ['hips', P.hips.clone().add(new THREE.Vector3(0, -0.03 * H, 0)), P.spine, 0.082], ...(tail ? [1, 2, 3].map((i) => ['tail.' + i, P['tail.' + i], i < 3 ? P['tail.' + (i + 1)] : tail, 0.03]) : []), ['spine', P.spine, P.chest, 0.076], ['chest', P.chest, P.upperChest, 0.078], ['upperChest', P.upperChest, mid(P.upperChest, P.neck, 0.7), 0.08], ['neck', mid(P.upperChest, P.neck, 0.85), P.head, 0.032], ['head', P.head.clone().add(new THREE.Vector3(0, 0.03 * H, 0)), P.head.clone().add(up), 0.085]];
  for (const S of ['left', 'right']) seg.push([S + 'Shoulder', P[S + 'Shoulder'], P[S + 'UpperArm'], 0.034], [S + 'UpperArm', P[S + 'UpperArm'], P[S + 'LowerArm'], 0.03], [S + 'LowerArm', P[S + 'LowerArm'], P[S + 'Hand'], 0.025], [S + 'Hand', P[S + 'Hand'], tip(S), 0.032], [S + 'UpperLeg', P[S + 'UpperLeg'], P[S + 'LowerLeg'], 0.05], [S + 'LowerLeg', P[S + 'LowerLeg'], P[S + 'Foot'], 0.036], [S + 'Foot', P[S + 'Foot'], P[S + 'Toes'], 0.034], [S + 'Toes', P[S + 'Toes'], toe[S], 0.03]);
  const SG = seg.map(([n, a, b, r]) => ({ n, i: id[n], a, d: b.clone().sub(a), l2: Math.max(1e-9, b.distanceToSquared(a)), r: r * H, arm: /Arm|Hand/.test(n) ? n.replace(/(Upper|Lower)Arm|Hand/, '') : null, leg: /Leg|Foot|Toes/.test(n), sg: n.startsWith('left') ? 1 : n.startsWith('right') ? -1 : 0 }));
  // 左右ちがう形: 頭は首の傾きにそって見る。顔のそばに上げた腕は、頭に付けない
  const segD = (s, p, v) => { v.copy(p).sub(s.a); const t = clamp(v.dot(s.d) / s.l2, 0, 1); return v.addScaledVector(s.d, -t).length() / s.r; }, hv = new THREE.Vector3(), headFree = (p) => { hv.copy(p).sub(chin); const u = hv.dot(roll); if (u < 0.01 * H || hv.addScaledVector(roll, -u).setZ(0).length() > 0.17 * H) return false; const h = segD(SG.find((s) => s.n === 'head'), p, hv); for (const s of SG) if (s.arm) { const d = segD(s, p, hv); if (d < 1.7 && d < h) return false; } return true; };
  const hdir = four ? chin.clone().sub(neck).normalize() : new THREE.Vector3(0, 1, 0), inHead = (p) => (beast ? p.clone().sub(chin).dot(hdir) > 0.01 * H && p.distanceTo(P.leftHand) > 0.07 * H && p.distanceTo(P.rightHand) > 0.07 * H : free ? headFree(p) : p.y > chin.y + 0.01 * H && Math.abs(p.x) < 0.17 * H && p.distanceTo(P.leftHand) > 0.08 * H && p.distanceTo(P.rightHand) > 0.08 * H);
  if (four) for (const s of SG) if (s.n === 'hips') { s.a = P.hips.clone().add(new THREE.Vector3(0, 0, -0.06 * H)); s.d = P.spine.clone().sub(s.a); s.l2 = s.d.lengthSq(); }
  const armD = {}; for (const S of ['left', 'right']) armD[S] = P[S + 'LowerArm'].clone().sub(P[S + 'UpperArm']).normalize();
  // 同じ場所の頂点をまとめ、つながりを調べる
  const key = new Map(), G = [], of = m.list.map(({ P: Q, n }) => { const a = new Uint32Array(n), q = 6000 / H; for (let i = 0; i < n; i++) { const k = `${Math.round(Q[i * 3] * q)},${Math.round(Q[i * 3 + 1] * q)},${Math.round(Q[i * 3 + 2] * q)}`; let g = key.get(k); if (g === undefined) { g = G.length / 3; key.set(k, g); G.push(Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]); } a[i] = g; } return a; });
  const N = G.length / 3, uf = Uint32Array.from({ length: N }, (_, i) => i), root = (i) => { while (uf[i] !== i) { uf[i] = uf[uf[i]]; i = uf[i]; } return i; }, E = [];
  m.list.forEach(({ I, n }, k) => { const a = of[k], T = I ? I.length : n; for (let t = 0; t < T; t += 3) { const q = [0, 1, 2].map((j) => a[I ? I[t + j] : t + j]); for (let j = 0; j < 3; j++) { const x = q[j], y = q[(j + 1) % 3]; if (x === y) continue; E.push(x, y); const rx = root(x), ry = root(y); if (rx !== ry) uf[rx] = ry; } } });
  const comp = new Map(); for (let i = 0; i < N; i++) { const r = root(i), y = G[i * 3 + 1]; let c = comp.get(r); if (!c) comp.set(r, (c = { n: 0, y0: 9, y1: -9, x: 0 })); c.n++; c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y); c.x += Math.abs(G[i * 3] - (free ? P.head.x : 0)); if (free) (c.c ??= new THREE.Vector3()).add(hv.set(G[i * 3], y, G[i * 3 + 2])); }
  // 体と別になっている長い髪や飾りは、頭に付ける
  for (const c of comp.values()) c.head = !four && c.y1 > chin.y + 0.02 * H && c.y0 > 0.3 * H && c.n < N * 0.6 && c.x / c.n < 0.16 * H && c.y0 > P.spine.y - 0.12 * H && !(free && (c.c.divideScalar(c.n), SG.some((s) => s.arm && segD(s, c.c, hv) < 2.2)));
  // 動物は体の太さがまちまちなので、骨ごとの太さを形から測りなおす
  let headR = 0; if (beast) {
    const pt = new THREE.Vector3(), q = new THREE.Vector3(), base = SG.map((s) => s.r), xs = []; for (let i = 0; i < N; i++) { pt.set(G[i * 3], G[i * 3 + 1], G[i * 3 + 2]); if (inHead(pt)) xs.push(Math.hypot(pt.x - P.head.x, four ? 0 : pt.z - P.head.z)); } xs.sort((a, b) => a - b); headR = clamp((xs[Math.floor(xs.length * 0.8)] || 0.1 * H) + 0.03 * H, 0.08 * H, 0.26 * H);
    for (let r = 0; r < 4; r++) { const ds = SG.map(() => []); for (let i = 0; i < N; i += Math.max(1, Math.floor(N / 6000))) { pt.set(G[i * 3], G[i * 3 + 1], G[i * 3 + 2]); if (inHead(pt)) continue; let b = 9e9, bk = -1, bd = 0; SG.forEach((s, k) => { if (/head|neck/.test(s.n) || (!free && s.sg && pt.x * s.sg < 0)) return; q.copy(pt).sub(s.a); const t = q.dot(s.d) / s.l2; if (t < -0.15 || t > 1.15) return; const d = q.addScaledVector(s.d, -clamp(t, 0, 1)).length(); if (d / s.r < b) { b = d / s.r; bk = k; bd = d; } }); if (bk >= 0) ds[bk].push(bd); }
      SG.forEach((s, k) => { const m2 = SG.findIndex((o) => o.n === s.n.replace(/^(left|right)/, (z) => (z === 'left' ? 'right' : 'left'))), L2 = m2 === k || m2 < 0 ? ds[k] : ds[k].concat(ds[m2]); if (L2.length < 8) return; L2.sort((a, b) => a - b); s.nr = clamp(L2[L2.length >> 1], base[k] * 0.35, base[k] * 3.2); }); for (const s of SG) if (s.nr) s.r = s.r * 0.4 + s.nr * 0.6; }
  }
  const W = new Float32Array(N * nb); const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    p.set(G[i * 3], G[i * 3 + 1], G[i * 3 + 2]); const o = i * nb; if (comp.get(root(i)).head || inHead(p)) { W[o + id.head] = 1; continue; }
    let b1 = 9e9, k1 = 0, b2 = 9e9, k2 = 0; for (const s of SG) {
      if (s.arm) { const S = s.arm; if (q.copy(p).sub(P[S + 'UpperArm']).dot(armD[S]) < 0.004 * H || (!free && p.x * s.sg < 0)) continue; } if (free && /UpperLeg/.test(s.n) && q.copy(p).sub(s.a).dot(s.d) < -0.01 * H * Math.sqrt(s.l2)) continue; if (!free && s.leg && (p.x * s.sg < -0.004 * H || p.y > P.hips.y)) continue;
      q.copy(p).sub(s.a); const t = clamp(q.dot(s.d) / s.l2, 0, 1), d = q.addScaledVector(s.d, -t).length() / s.r; if (d < b1) { b2 = b1; k2 = k1; b1 = d; k1 = s.i; } else if (d < b2) { b2 = d; k2 = s.i; } }
    W[o + k1] = 1; if (b2 < 9e8) { const f = clamp((b1 / b2 - 0.72) / 0.28, 0, 1) * 0.5; W[o + k1] = 1 - f; W[o + k2] += f; }
    // すその広がった服は、腰にも付いていかせて裂けを防ぐ
    const s = SG.find((z) => z.i === k1); if (s.leg && /UpperLeg|LowerLeg/.test(s.n)) { const f = clamp((b1 - 1.5) / 1.6, 0, 1) * 0.6; if (f) { for (let k = 0; k < nb; k++) W[o + k] *= 1 - f; W[o + id.hips] += f * 0.7; W[o + id[s.sg > 0 ? 'rightUpperLeg' : 'leftUpperLeg']] += f * 0.3; } }
  }
  // 小さな升目にまとめてから、つながった升目どうしでなじませる。同じ升目に入る重ね着の層は同じ動きになり、肌が突き抜けにくい
  const cell = 0.011 * H, cls = (o) => { let b = 0, k = 0; for (let q = 0; q < nb; q++) if (W[o + q] > b) { b = W[o + q]; k = q; } const n = names[k]; return /^(left|right)(Upper|Lower)Arm|Hand/.test(n) ? (n[0] === 'l' ? 1 : 2) : /Leg|Foot|Toes/.test(n) ? (n[0] === 'l' ? 3 : 4) : n === 'head' ? 5 : n.startsWith('tail') ? 6 : 0; };
  const cells = new Map(), at = new Uint32Array(N), cen = [], cnt = []; for (let i = 0; i < N; i++) { const k = `${Math.floor(G[i * 3] / cell)},${Math.floor(G[i * 3 + 1] / cell)},${Math.floor(G[i * 3 + 2] / cell)},${cls(i * nb)}`; let c = cells.get(k); if (c === undefined) { c = cnt.length; cells.set(k, c); cnt.push(0); cen.push(0, 0, 0); } at[i] = c; cnt[c]++; for (let q = 0; q < 3; q++) cen[c * 3 + q] += G[i * 3 + q]; }
  const M = cnt.length; for (let c = 0; c < M; c++) for (let q = 0; q < 3; q++) cen[c * 3 + q] /= cnt[c];
  const nei = Array.from({ length: M }, () => new Set()); // 左右ちがう形: 体にくっついた手先・前腕や、ふれ合ったひざ下は、なじませない（離したときに体を引っぱらないように）
  const part = free ? Uint8Array.from({ length: M }) : null, cutAt = (x, y) => x !== y && ((x > 0 && y > 0) || (x < 3 && x > 0 && y === 0) || (y < 3 && y > 0 && x === 0)), pv = free ? new Uint8Array(N) : null; if (free) for (let i = 0; i < N; i++) { let b = 0, k = 0; for (let q = 0; q < nb; q++) if (W[i * nb + q] > b) { b = W[i * nb + q]; k = q; } const n = names[k]; pv[i] = /LowerArm|Hand/.test(n) ? (n[0] === 'l' ? 1 : 2) : /LowerLeg|Foot|Toes/.test(n) ? (n[0] === 'l' ? 3 : 4) : /UpperArm/.test(n) ? (n[0] === 'l' ? 5 : 6) : 0; part[at[i]] = pv[i]; } const cut = (x, y) => cutAt(x, y) && !(Math.min(x, y) === 1 && Math.max(x, y) === 5) && !(Math.min(x, y) === 2 && Math.max(x, y) === 6);
  for (let e = 0; e < E.length; e += 2) { const a = at[E[e]], b = at[E[e + 1]]; if (a !== b && !(free && cut(part[a], part[b]))) { nei[a].add(b); nei[b].add(a); } }
  let C = new Float32Array(M * nb), C2 = new Float32Array(M * nb); for (let i = 0; i < N; i++) for (let k = 0; k < nb; k++) C[at[i] * nb + k] += W[i * nb + k] / cnt[at[i]];
  const it = beast ? 26 : 16; for (let r = 0; r < it; r++) { for (let c = 0; c < M; c++) { const o = c * nb, d = nei[c].size; for (let k = 0; k < nb; k++) C2[o + k] = d ? C[o + k] * 0.4 : C[o + k]; if (d) for (const b of nei[c]) for (let k = 0, u = b * nb, f = 0.6 / d; k < nb; k++) C2[o + k] += C[u + k] * f; } [C, C2] = [C2, C]; }
  W.fill(0); for (let i = 0; i < N; i++) { const o = i * nb, a = at[i]; let sum = 0; const add = (c) => { const dx = G[i * 3] - cen[c * 3], dy = G[i * 3 + 1] - cen[c * 3 + 1], dz = G[i * 3 + 2] - cen[c * 3 + 2], w = Math.exp(-(dx * dx + dy * dy + dz * dz) / (cell * cell * 0.9)) + 1e-6; sum += w; for (let k = 0, u = c * nb; k < nb; k++) W[o + k] += C[u + k] * w; }; add(a); for (const b of nei[a]) add(b); for (let k = 0; k < nb; k++) W[o + k] /= sum; }
  const G0 = free && !four ? Float32Array.from(G) : null, st = G0 ? straighten({ H, P, G, W, N, id, names, toe, sole, tail, height }) : null; build();
  const SI = new Uint16Array(N * 4), SW = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const o = i * nb, e = []; for (let k = 0; k < nb; k++) if (W[o + k] > 0.004) { const f = k === id.leftHand ? HF.left : k === id.rightHand ? HF.right : null; f ? fingerSplit(f, (G0 || G)[i * 3], (G0 || G)[i * 3 + 1], (G0 || G)[i * 3 + 2], e, W[o + k], k) : e.push([W[o + k], k]); } e.sort((a, b) => b[0] - a[0]); e.length = Math.min(4, e.length); const s = e.reduce((a, b) => a + b[0], 0) || 1; e.forEach(([w, k], j) => { SI[i * 4 + j] = k; SW[i * 4 + j] = w / s; }); if (!e.length) SW[i * 4] = 1; }
  // ── できあがり ──
  const nm = new THREE.Matrix3(), nv = new THREE.Vector3(), rot = new THREE.Matrix4().makeRotationY((yaw * Math.PI) / 180).multiply(new THREE.Matrix4().makeRotationX((pitch * Math.PI) / 180));
  m.list.forEach(({ o, P: Q, n, I }, k) => {
    const g = new THREE.BufferGeometry(), A = o.geometry.attributes, a = of[k], si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { si[i * 4 + j] = SI[a[i] * 4 + j]; sw[i * 4 + j] = SW[a[i] * 4 + j]; }
    g.setAttribute('position', new THREE.BufferAttribute(Q, 3)); for (const s of ['uv', 'uv1', 'color']) if (A[s]) g.setAttribute(s, A[s]); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); if (I) g.setIndex(new THREE.BufferAttribute(I, 1)); for (const x of o.geometry.groups) g.addGroup(x.start, x.count, x.materialIndex);
    if (A.normal && o.isSkinnedMesh) { const T = rot.clone().multiply(o.matrixWorld), a = new THREE.Vector3(), b = new THREE.Vector3(), f = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a.fromBufferAttribute(A.position, i); b.fromBufferAttribute(A.normal, i).multiplyScalar(0.01 * (a.length() + 0.1)).add(a); o.applyBoneTransform(i, a); o.applyBoneTransform(i, b); a.applyMatrix4(T); b.applyMatrix4(T).sub(a).normalize().toArray(f, i * 3); } g.setAttribute('normal', new THREE.BufferAttribute(f, 3)); }
    else if (A.normal) { nm.getNormalMatrix(rot.clone().multiply(o.matrixWorld)); const f = new Float32Array(n * 3); for (let i = 0; i < n; i++) nv.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize().toArray(f, i * 3); g.setAttribute('normal', new THREE.BufferAttribute(f, 3)); } else g.computeVertexNormals();
    if (st) { // 起こし直した形にする。くっついていた所は、伸びた三角形を取りのぞく
      const nr = g.attributes.normal, v = new THREE.Vector3(), e = new THREE.Matrix3(); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) Q[i * 3 + j] = G[a[i] * 3 + j]; if (nr) { e.fromArray(st.mats, a[i] * 9); if (Math.abs(e.determinant()) > 1e-4) e.invert().transpose(); v.fromBufferAttribute(nr, i).applyMatrix3(e).normalize(); nr.setXYZ(i, v.x, v.y, v.z); } }
      const len = (A, x, y) => Math.hypot(A[x * 3] - A[y * 3], A[x * 3 + 1] - A[y * 3 + 1], A[x * 3 + 2] - A[y * 3 + 2]), T = I ? I.length : n, idx = [], gs = g.groups.length ? g.groups.map((x) => ({ ...x })) : null, cntOf = gs?.map(() => 0); let lost = 0; for (let t = 0; t < T; t += 3) { const q = [0, 1, 2].map((j) => (I ? I[t + j] : t + j)), b = q.map((x) => a[x]); let bad = false; for (let j = 0; j < 3; j++) { const x = b[j], y = b[(j + 1) % 3]; if (x !== y && cut(pv[x], pv[y]) && len(G, x, y) > 3 * len(G0, x, y) + 0.012 * H) bad = true; } if (bad) { lost++; continue; } if (gs) { const w = gs.findIndex((x) => t >= x.start && t < x.start + x.count); if (w >= 0) cntOf[w] += 3; } idx.push(...q); }
      if (lost) { g.setIndex(idx); if (gs) { let s0 = 0; g.clearGroups(); gs.forEach((x, w) => { g.addGroup(s0, cntOf[w], x.materialIndex); s0 += cntOf[w]; }); } } }
    const s = new THREE.SkinnedMesh(g, o.material); s.name = o.name || 'mesh' + k; out.add(s); s.bind(skel, new THREE.Matrix4());
  });
  const wide = beast ? SG.reduce((a, s) => (/^(hips|spine|chest)$/.test(s.n) ? Math.max(a, s.r) : a), 0) : 0;
  out.userData.rig = { verts: N, smooth: it, headR, wide, tail: tail ? { 'tail.1': P['tail.2'].toArray(), 'tail.2': P['tail.3'].toArray(), 'tail.3': (st?.tail || tail).toArray() } : null }; return out;
}
