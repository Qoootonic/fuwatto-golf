// ボールの物理。描画とは無関係で、同じ入力からは必ず同じ結果になる（予測線・リプレイ・対戦相手にも使える）
import { S } from './terrain.js';
import { clamp, smooth } from '../core/math.js';
export const YD = 0.9144, DT = 1 / 120, G = 9.81, R = 0.0225, CUP = 0.085;
const DRAG = 0.0027, LIFT = 0.0078; // 抵抗と揚力（速度の 2 乗にかかる）
// e: 弾み / f: 着地で失う前への速さ / mu: 転がりの抵抗 / lie: 打つときの飛距離の倍率
export const GROUND = {
  [S.TEE]: { e: 0.32, f: 0.6, mu: 0.3, lie: 1 }, [S.FAIR]: { e: 0.32, f: 0.6, mu: 0.3, lie: 1 }, [S.SEMI]: { e: 0.27, f: 0.64, mu: 0.42, lie: 0.95 }, [S.ROUGH]: { e: 0.19, f: 0.7, mu: 0.6, lie: 0.86 },
  [S.SAND]: { e: 0.04, f: 0.82, mu: 1.1, lie: 0.7 }, [S.GREEN]: { e: 0.27, f: 0.58, mu: 0.062, lie: 1 }, [S.OB]: { e: 0.2, f: 0.52, mu: 0.45, lie: 1 }, [S.WATER]: { e: 0, f: 1, mu: 2, lie: 1 },
};
const CALM = { mu: 1, green: 1, e: 1, air: 1 };
export const rollSpeed = (d) => Math.sqrt(2 * GROUND[S.GREEN].mu * G * d); // 平らなグリーンで d(m) 転がる初速

// 打ち出し。speed=m/s, up=打ち出し角, back=逆回転, side=横回転(+で右へ曲がる), dir=向き(ラジアン、+で右)
export function launch({ x, y, z }, { speed, up, dir, back = 0, side = 0, drag = 1, putt = false, k = null }) { // k: クラブのくせ（data/clubs2.js）
  const c = Math.cos(up) * speed; return { k, skips: 0, x, y, z, vx: Math.cos(dir) * c, vy: Math.sin(up) * speed, vz: Math.sin(dir) * c, back, side, drag, air: !putt, putt, t: 0, stop: false, land: null, events: [], bounce: 0 };
}
export class Sim {
  constructor(terrain, { wind = [0, 0], pin = null, clock = null } = {}) { this.T = terrain; this.wx = terrain?.wx || CALM; /* 天気 */ this.clock = clock; /* パターゴルフの動くかべの時刻 */ this.wind = wind; this.pin = pin; }
  step(b) {
    if (b.stop) return; b.t += DT; b.events.length = 0; const T = this.T; if (b.air) this.fly(b); else this.roll(b);
    if (!Number.isFinite(b.x + b.y + b.z)) { b.stop = true; b.end = S.OB; } if (b.t > (this.T?.touch ? 28 : 60)) this.rest(b); // パターゴルフは、動くかべにつつかれ続けても 28 秒で終わり
    if (T && !b.stop && !b.air && !b.up) { const s = T.surface(b.x, b.z); if (s === S.WATER) this.splash(b); }
  }
  windAt(h, w = 1) { const k = (0.45 + 0.75 * smooth(0, 32, h)) * w; return [this.wind[0] * k, this.wind[1] * k]; }
  fly(b) {
    const T = this.T, g0 = T ? T.height(b.x, b.z) : 0, [wx, wz] = this.windAt(b.y - g0, b.k?.wind), rx = b.vx - wx, ry = b.vy, rz = b.vz - wz, v = Math.hypot(rx, ry, rz), h = Math.hypot(rx, rz) || 1e-6, k = DRAG * b.drag * this.wx.air * v, l = LIFT * b.drag * Math.min(b.back, 1.15) * v, sd = 0.0022 * b.drag * b.side * v;
    // 揚力は進行方向に直角で上向き、横回転は水平に曲げる
    b.vx += (-k * rx - (l * rx * ry) / h - rz * sd) * DT; b.vy += (-G - k * ry + l * h) * DT; b.vz += (-k * rz - (l * rz * ry) / h + rx * sd) * DT;
    const px = b.x, py = b.y, pz = b.z; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; b.back *= 1 - 0.09 * DT;
    if (!T) { if (b.y <= 0 && b.vy < 0) { b.stop = true; b.land = { x: b.x, y: 0, z: b.z }; } return; }
    this.trees(b); this.flag(b, px, py, pz);
    const [dw, lv] = T.wet ? T.sdWater(b.x, b.z) : [9, 0]; if (dw < 4 && b.y < lv && T.height(b.x, b.z) < lv) return this.splash(b, lv);
    const g = T.height(b.x, b.z) + R; if (b.y > g) return; b.y = g; this.hit(b);
  }
  hit(b) { // 着地
    const T = this.T, s = T.surface(b.x, b.z), P = GROUND[s], [gx, gz] = T.grad(b.x, b.z), n = 1 / Math.hypot(gx, 1, gz), nx = -gx * n, ny = n, nz = -gz * n, vn = b.vx * nx + b.vy * ny + b.vz * nz; if (vn >= 0) return;
    let tx = b.vx - vn * nx, ty = b.vy - vn * ny, tz = b.vz - vn * nz; const tv = Math.hypot(tx, ty, tz) || 1e-6, hard = Math.min(1, -vn / 14);
    if (!b.land) b.land = { x: b.x, y: b.y, z: b.z, s }; b.events.push({ k: 'bounce', s, v: -vn, n: b.bounce }); b.bounce++;
    // 逆回転は前への勢いを削り、強ければ少し戻る
    const bite = (s === S.GREEN ? 7.5 : s === S.SAND ? 0 : 4.5) * Math.max(-0.5, b.back - 0.35) * hard, nt = Math.max(-1.6, tv * (1 - P.f * (0.55 + 0.45 * hard)) - bite); tx *= nt / tv; ty *= nt / tv; tz *= nt / tv; b.back *= 0.42; b.side *= 0.3;
    const up = -vn * Math.min(0.8, P.e * this.wx.e * (b.k?.hop ?? 1)) * (1 - 0.35 * hard); if (up > 0.55) { b.vx = tx + nx * up; b.vy = ty + ny * up; b.vz = tz + nz * up; } else { b.air = false; b.vx = tx; b.vz = tz; b.vy = 0; }
  }
  roll(b) {
    if (b.up > 0) { b.uv -= G * DT; b.up += b.uv * DT; b.x += b.vx * DT; b.z += b.vz * DT; this.T.touch(b, this.clock); if (b.up <= 0) { b.up = 0; b.vx *= 0.92; b.vz *= 0.92; b.events.push({ k: 'bounce', s: S.GREEN, v: 1, n: 1 }); } b.y = this.T.height(b.x, b.z) + R + b.up; return; } // パターゴルフのジャンプ台
    const T = this.T, s = T.surface(b.x, b.z), P = T.putt && s === S.SAND ? { mu: 0.3 } : GROUND[s], wet = s === S.GREEN ? this.wx.green : this.wx.mu, [gx, gz] = T.grad(b.x, b.z), v = Math.hypot(b.vx, b.vz), sl = Math.hypot(gx, gz);
    if (v < 0.045 && (0.714 * sl) / (1 + sl * sl) <= P.mu * wet * (T.slick?.(b.x, b.z) ?? 1)) return this.rest(b);
    const k = 0.714 * G / (1 + sl * sl); b.vx -= gx * k * DT; b.vz -= gz * k * DT; const dv = (s === S.GREEN && !b.putt ? P.mu + 0.2 * clamp((v - 0.6) / 2.4, 0, 1) : P.mu) * wet * (T.slick?.(b.x, b.z) ?? 1) * (b.k?.run ?? 1) * (T.touch && b.t > 16 ? 1 + (b.t - 16) * 0.5 : 1) * G * DT, v2 = Math.hypot(b.vx, b.vz); if (v2 <= dv) { b.vx = b.vz = 0; } else { b.vx *= 1 - dv / v2; b.vz *= 1 - dv / v2; }
    const px = b.x, pz = b.z; b.x += b.vx * DT; b.z += b.vz * DT; const y = T.height(b.x, b.z) + R;
    if (v > 5 && !T.putt && b.y + b.vy * DT - y > 0.02) { b.air = true; b.vy = gx * b.vx + gz * b.vz; } else { b.vy = (y - b.y) / DT; b.y = y; if (b.vy > 6) b.vy = 6; }
    if (this.pin) this.cup(b, px, pz); if (T.touch) { if (!b.stop) { const x = b.x, z = b.z; T.touch(b, this.clock); if (b.x !== x || b.z !== z) b.y = T.height(b.x, b.z) + R; if (b.held > 50) this.rest(b); } } else this.trunk(b);
  }
  cup(b, px, pz) {
    const [cx, cz] = this.pin, dx = b.x - px, dz = b.z - pz, l = dx * dx + dz * dz, t = l ? clamp(((cx - px) * dx + (cz - pz) * dz) / l, 0, 1) : 0, qx = px + dx * t - cx, qz = pz + dz * t - cz, d = Math.hypot(qx, qz) / (b.k?.cup ?? 1), v = Math.hypot(b.vx, b.vz); if (d > CUP) { b.lip = false; return; }
    const lim = 2.7 * Math.sqrt(Math.max(0, 1 - (d / CUP) ** 2)) + 0.12; if (v < lim) { b.stop = true; b.holed = true; b.x = cx; b.z = cz; b.y -= 0.12; b.events.push({ k: 'cup', v }); return; }
    if (!b.lip) { b.lip = true; const q = (d / CUP) * Math.sign(b.vx * qz - b.vz * qx || 1), a = 0.55 * q * Math.min(1, 3 / v), c = Math.cos(a), n = Math.sin(a), vx = b.vx; b.vx = (vx * c - b.vz * n) * 0.72; b.vz = (vx * n + b.vz * c) * 0.72; b.events.push({ k: 'lip', v }); }
  }
  flag(b, px, py, pz) { // 旗竿
    if (!this.pin || b.putt) return; const [cx, cz] = this.pin, base = this.T.height(cx, cz); if (b.y > base + 2.2) return; const dx = b.x - px, dz = b.z - pz, l = dx * dx + dz * dz || 1e-9, t = clamp(((cx - px) * dx + (cz - pz) * dz) / l, 0, 1), d = Math.hypot(px + dx * t - cx, pz + dz * t - cz);
    if (d < 0.045 && !b.flag) { b.flag = true; b.vx *= -0.12; b.vz *= -0.12; b.vy *= 0.35; b.events.push({ k: 'flag' }); }
    if (d < CUP * 0.8 && b.y < base + R * 2 && Math.hypot(b.vx, b.vz) < 9) { b.stop = b.holed = true; b.x = cx; b.z = cz; b.y = base - 0.1; b.events.push({ k: 'cup', v: Math.hypot(b.vx, b.vy, b.vz) }); }
  }
  near(b) { return this.T.cells.get(Math.floor(b.x / 10) + ',' + Math.floor(b.z / 10)); }
  trees(b) {
    const L = this.near(b); if (!L) return; for (const t of L) {
      const y = (b.y - t.y) / t.h; if (y > 1 || y < 0) continue; const d = Math.hypot(b.x - t.x, b.z - t.z), rr = t.pine ? (y < 0.16 ? 0 : t.r * (1 - y) * 1.15) : y < 0.3 ? 0 : t.r * Math.sqrt(Math.max(0, 1 - ((y - 0.65) / 0.36) ** 2));
      if (d < 0.24 * t.k && y < 0.7) this.bonk(b, t, d); else if (d < rr) { const k = b.k?.cut ? 1 : 1 - 7.5 * DT; b.vx *= k; b.vy *= k; b.vz *= k; if (b.leaf !== t) { b.leaf = t; b.events.push({ k: 'leaf' }); } } } }
  trunk(b) { const L = this.near(b); if (L) for (const t of L) { const d = Math.hypot(b.x - t.x, b.z - t.z); if (d < 0.24 * t.k) this.bonk(b, t, d); } }
  bonk(b, t, d) { const nx = (b.x - t.x) / (d || 1), nz = (b.z - t.z) / (d || 1), vn = b.vx * nx + b.vz * nz; if (vn < 0) { b.vx -= 1.4 * vn * nx; b.vz -= 1.4 * vn * nz; b.vx *= 0.6; b.vz *= 0.6; b.events.push({ k: 'wood' }); } }
  splash(b, lv) { if (b.air && b.skips < (b.k?.skip || 0) && Math.hypot(b.vx, b.vz) > 7) { b.skips++; b.y = (lv ?? b.y) + 0.03; b.vy = 1.6 + Math.abs(b.vy) * 0.32; b.vx *= 0.74; b.vz *= 0.74; b.back *= 0.4; b.events.push({ k: 'skip' }); return; } b.stop = true; b.end = S.WATER; b.y = lv ?? this.T.sdWater(b.x, b.z)[1]; b.events.push({ k: 'splash' }); }
  rest(b) { b.stop = true; b.vx = b.vy = b.vz = 0; b.end = this.T.surface(b.x, b.z); }
  run(b, path, every = 6, upto = null) { let i = 0; path?.push([b.x, b.y, b.z]); while (!b.stop && !(upto === 'land' && b.land) && i < 7500) { this.step(b); if (path && ++i % every === 0) path.push([b.x, b.y, b.z]); else if (!path) i++; } path?.push([b.x, b.y, b.z]); return b; }
}
// クラブごとに「何 % で何 m/s か」の表を作る。平らなフェアウェイで止まるまでの距離が、power に比例するように合わせる
const FLAT = { hole: { water: [] }, height: () => 0, grad: () => [0, 0], surface: () => S.FAIR, cells: new Map() }, tables = new Map();
export function speedFor(club, power) {
  let t = tables.get(club.id); if (!t) { t = [0]; const sim = new Sim(FLAT), one = (v) => { const b = launch({ x: 0, y: R, z: 0 }, { speed: v, up: (club.launch * Math.PI) / 180, dir: 0, back: club.spin, drag: club.drag ?? 1, k: club }); while (!b.stop && b.t < 60) sim.step(b); return b.x; }; for (let i = 1; i <= 24; i++) { // 前の 2 つから見当をつけ、はさみうちで合わせる
      const goal = club.yd * YD * (i / 20); let g = i > 2 ? 2 * t[i - 1] - t[i - 2] : t[i - 1] + 6, a = t[i - 1], fa = (i > 1 ? club.yd * YD * ((i - 1) / 20) : 0) - goal, z = g * 1.04, fz = one(z) - goal; while (fz < 0 && z < 2000) { a = z; fa = fz; z *= 1.12; fz = one(z) - goal; } let m = z;
      for (let k = 0; k < 14; k++) { m = k % 4 === 3 ? (a + z) / 2 : a + ((z - a) * -fa) / (fz - fa); const f = one(m) - goal; if (Math.abs(f) < 0.03) break; if (f < 0) { a = m; fa = f; } else { z = m; fz = f; } } t.push(m); } tables.set(club.id, t); }
  const x = clamp(power, 0, 1.2) * 20, i = Math.min(23, Math.floor(x)); return t[i] + (t[i + 1] - t[i]) * (x - i);
}
