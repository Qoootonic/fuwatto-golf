// パターゴルフの庭。Terrain と同じ使い方ができる（height / grad / surface / sd…）ので、物理・絵・画面はそのまま動く
//  9 ホールの道を 3×3 にならべ（10〜18番は、もう 1 つの庭）、道のふちは「境目までの距離」でかべにする。動くかべは時刻だけで場所が決まる
import { clamp, lerp, smooth } from '../core/math.js';
import { Terrain, S, noise, rng } from './terrain.js';
import { THEMES } from './data/themes.js';
import { R, DT } from './physics.js';
const CW = 23, CH = 15.5, MARGIN = 32, STEP = 0.26, MILL = 0.3, LV = -0.13; // MILL: 風車の通り道の半分の幅
const box = (x, z, [cx, cz, hx, hz, a = 0]) => { const c = Math.cos(a), n = Math.sin(a), dx = x - cx, dz = z - cz, u = Math.abs(dx * c + dz * n) - hx, v = Math.abs(-dx * n + dz * c) - hz; return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0); };
const ell = (x, z, [cx, cz, rx, rz]) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
const poly = (x, z, P) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[i], [bx, bz] = P[j], ex = bx - ax, ez = bz - az, wx = x - ax, wz = z - az, t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez || 1), 0, 1); d = Math.min(d, (wx - ex * t) ** 2 + (wz - ez * t) ** 2); const c = z >= az, k = z < bz, m = ex * wz > ez * wx; if ((c && k && m) || (!c && !k && !m)) s = -s; } return s * Math.sqrt(d); }; // 多角形
const seg = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
// 道 1 本（ホールの中の座標）
export class Lane {
  constructor(h) {
    this.h = h; const F = (k) => h.f.filter((q) => q[0] === k).map((q) => q.slice(1)); for (const k of ['bump', 'ridge', 'step', 'stepz', 'bank', 'sand', 'pond', 'bridge', 'island', 'box', 'post', 'slide', 'mill', 'boost', 'warp', 'kick', 'cross', 'hop', 'ridgez', 'ice', 'gate']) this[k] = F(k);
    this.walls = [...this.box]; for (const [x, z] of this.mill) for (const s of [-1, 1]) this.walls.push([x, z + s * (MILL + 0.5), 0.55, 0.5]); // 風車の土台
    const B = [99, 99, -99, -99], add = (x, z, r) => { B[0] = Math.min(B[0], x - r); B[1] = Math.min(B[1], z - r); B[2] = Math.max(B[2], x + r); B[3] = Math.max(B[3], z + r); }; for (const s of h.shape) s[0] === 'o' ? add(s[1], s[2], s[3]) : s[0] === 'g' ? s.slice(1).forEach((p) => add(p[0], p[1], 0)) : s.slice(2).forEach((p) => add(p[0], p[1], s[1])); this.bb = B; this.polys = h.shape.map((s) => (s[0] === 'g' ? s.slice(1) : null));
  }
  edge(x, z) { let d = 99; const H = this.h.shape; for (let n = 0; n < H.length; n++) { const s = H[n]; if (this.polys[n]) d = Math.min(d, poly(x, z, this.polys[n])); else if (s[0] === 'o') d = Math.min(d, Math.hypot(x - s[1], z - s[2]) - s[3]); else for (let i = 2; i < s.length - 1; i++) d = Math.min(d, seg(x, z, s[i], s[i + 1]) - s[1]); } return d; } // 道の外が正
  inner(x, z) { let d = 99; for (const b of this.walls) d = Math.min(d, box(x, z, b)); for (const [cx, cz, r] of this.post) d = Math.min(d, Math.hypot(x - cx, z - cz) - r); for (const b of this.kick) d = Math.min(d, box(x, z, b)); return d; } // 道の中のかべ（中が負）
  sd(x, z) { return Math.max(this.edge(x, z), -this.inner(x, z)); }
  pondAt(x, z) { let d = 99; for (const p of this.pond) d = Math.min(d, ell(x, z, p)); for (const b of this.bridge) d = Math.max(d, -box(x, z, b)); for (const [cx, cz, r] of this.island) d = Math.max(d, r - Math.hypot(x - cx, z - cz)); return d; }
  sandAt(x, z) { let d = 99; for (const p of this.sand) d = Math.min(d, ell(x, z, p)); return d; }
  iceAt(x, z) { for (const p of this.ice) if (ell(x, z, p) < 0) return true; return false; }
  timed() { return !!(this.slide.length || this.mill.length || this.cross.length || this.gate.length); }
  // 出たり引っこんだりするかべ: 0 = 引っこんでいる、1 = 出ている
  pop(t, [, , , , , T, o]) { const u = (((t / T + o) % 1) + 1) % 1; return smooth(0.46, 0.54, u) * smooth(1, 0.92, u); }
  lift(x, z) {
    let h = 0; for (const [cx, cz, a, r] of this.bump) h += a * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r)); for (const [cx, a, w] of this.ridge) { const u = Math.abs(x - cx) / w; if (u < 1) h += a * (0.5 + 0.5 * Math.cos(u * Math.PI)); } for (const [cz, a, w] of this.ridgez) { const u = Math.abs(z - cz) / w; if (u < 1) h += a * (0.5 + 0.5 * Math.cos(u * Math.PI)); } for (const [a, b, d] of this.step) h += d * smooth(a, b, x); for (const [a, b, d] of this.stepz) h += d * smooth(a, b, z); for (const [a, b, k] of this.bank) h += k * z * smooth(a - 0.8, a, x) * smooth(b + 0.8, b, x); return h;
  }
  // 動くかべの、時刻 t の場所
  moving(t) { const L = this.slide.map(([x, z, hx, hz, dx, dz, T]) => { const s = Math.sin((t / T) * 6.2832), v = (Math.cos((t / T) * 6.2832) * 6.2832) / T; return { b: [x + dx * s, z + dz * s, hx, hz], v: [dx * v, dz * v] }; }); for (const [x, z, T] of this.mill) if (this.shut(t, T)) L.push({ b: [x - 0.62, z, 0.05, MILL + 0.1], v: [0, 0], mill: true }); for (const g of this.gate) if (this.pop(t, g) > 0.4) L.push({ b: g.slice(0, 5), v: [0, 0], gate: true }); for (const [x, z, r, T] of this.cross) { const a = this.turn(t, T), w = 6.2832 / T; for (const q of [0, 1.5708]) L.push({ b: [x, z, r, 0.07, a + q], at: (u, v) => [-w * (v - z), w * (u - x)], v: [0, 0], cross: true }); } return L; }
  turn(t, T) { return (t / T) * 6.2832; } // 回る十字の角度。T 秒で 1 回り
  spin(t, T) { return (t / T) * 1.5708 * 1; } // 風車の羽の角度。T 秒で 1 枚分
  shut(t, T) { const u = ((t / T) % 1 + 1) % 1; return u < 0.17 || u > 0.83; } // 羽が下に来ている間
}
export class PuttTerrain extends Terrain {
  constructor(hole, course) { super({ putt: true, hole, c: course }); }
  init({ hole, c: course }) {
    this.course = course; this.putt = true; this.from = hole.no > 9 ? 9 : 0; this.lanes = course.holes.slice(this.from, this.from + 9).map((h, i) => { const l = new Lane(h), row = Math.floor(i / 3), back = row % 2, col = back ? 2 - (i % 3) : i % 3, [a, b, c, d] = l.bb; l.s = back ? -1 : 1; l.ox = (col - 1) * CW - l.s * ((a + c) / 2); l.oz = (row - 1) * CH - l.s * ((b + d) / 2); l.i = i; return l; });
    this.x0 = -CW * 1.5 - MARGIN; this.x1 = -this.x0; this.z0 = -CH * 1.5 - MARGIN; this.z1 = -this.z0; this.cz = () => 0; this.cw = () => CH * 1.5 + 6; this.ch = () => 0; this.wd = this.cw; this.SG = this.x1; this.on = (s, d = 0) => [this.x0 + ((s + 30) / (this.SG + 70)) * (this.x1 - this.x0), d];
    const water = this.lanes.flatMap((l) => l.pond.map(([x, z, rx, rz]) => { const [a, b] = this.world(l, x, z); return [a, b, rx, rz, 0, LV]; }));
    for (const l of this.lanes) { const [x, z] = this.world(l, 0, 0), [px, pz] = this.world(l, ...l.h.pin); l.hole = { ...l.h, seed: course.seed, trees: 150, wind: [0, 0], tee: { x, z, h: 0, rx: 0.5, rz: 0.5 }, green: { x: px, z: pz, rx: 2, rz: 2, h: 0 }, pins: [[px, pz]], water, bunkers: [], line: [], ob: 999 }; }
    this.wet = water.length > 0; this.select(hole.no); const axis = (a, b, m) => { const o = [a]; while (o.at(-1) < b) { const v = o.at(-1), d = Math.abs(v) - m; o.push(v + Math.min(2.6, STEP + Math.max(0, d) * 0.12)); } return new Float64Array(o); }; this.X = axis(this.x0, this.x1, CW * 1.5); this.Z = axis(this.z0, this.z1, CH * 1.5);
  }
  has(no) { return !!this.lanes[no - 1 - this.from]; }
  select(no) { this.lane = this.lanes[no - 1 - this.from]; this.hole = this.lane.hole; return this.hole; }
  world(l, x, z) { return [l.ox + l.s * x, l.oz + l.s * z]; }
  local(l, x, z) { return [(x - l.ox) * l.s, (z - l.oz) * l.s]; }
  at(x, z) { const c = clamp(Math.floor(x / CW + 1.5), 0, 2), r = clamp(Math.floor(z / CH + 1.5), 0, 2); return this.lanes[r * 3 + (r % 2 ? 2 - c : c)]; } // いちばん近い道
  near9(x, z) { let d = 99; for (const l of this.lanes) d = Math.min(d, l.edge(...this.local(l, x, z))); return d; }
  // ── 境目までの距離 ──
  sdGreen(x, z) { const l = this.at(x, z), p = this.local(l, x, z); return l.edge(...p); }
  sdTee() { return 99; }
  sdFair(x, z) { return Math.max(Math.abs(x) - CW * 1.5 - 5 - noise(z / 9, 2, 5) * 3, Math.abs(z) - CH * 1.5 - 5 - noise(x / 9, 4, 5) * 3); }
  sdSand(x, z) { const l = this.at(x, z), p = this.local(l, x, z); return l.sand.length ? Math.max(l.sandAt(...p), l.edge(...p)) : 99; }
  sdWater(x, z) { const l = this.at(x, z); if (!l.pond.length) return [99, LV]; const p = this.local(l, x, z); return [Math.max(l.pondAt(...p), l.edge(...p)), LV]; }
  sdSea() { return 99; }
  make(x, z) {
    const l = this.at(x, z), [u, v] = this.local(l, x, z), d = l.edge(u, v), out = Math.max(0, this.sdFair(x, z)), park = noise(x / 7, z / 7, 4) * 0.07 * smooth(1, 4, d) + smooth(0, 30, out) * (3.5 + 3 * noise(x / 24, z / 24, 9)) + noise(x / 11, z / 11, 6) * 0.35 * smooth(0, 8, out);
    if (d > 3) return park; let h = l.lift(u, v); if (l.pond.length) { const w = Math.max(l.pondAt(u, v), d); h -= 0.5 * smooth(0.12, -0.3, w); } if (l.sand.length) h -= 0.05 * smooth(0.05, -0.4, l.sandAt(u, v)); return lerp(h, park, smooth(0.2, 3, d));
  }
  // 池のある道では、格子のあらさで橋から落ちないように、式の高さをそのまま使う
  exact(x, z) { const l = this.at(x, z); if (!l.pond.length) return null; const [u, v] = this.local(l, x, z); return l.edge(u, v) < 0.1 && l.pondAt(u, v) > -0.06 ? [l, u, v] : null; }
  height(x, z) { const q = this.exact(x, z); return q ? q[0].lift(q[1], q[2]) : super.height(x, z); }
  grad(x, z) { const q = this.exact(x, z); if (!q) return super.grad(x, z); const [l, u, v] = q, e = 0.02; return [((l.lift(u + e, v) - l.lift(u - e, v)) / (2 * e)) * l.s, ((l.lift(u, v + e) - l.lift(u, v - e)) / (2 * e)) * l.s]; }
  surface(x, z) { const l = this.at(x, z), [u, v] = this.local(l, x, z); if (l.edge(u, v) < 0) { if (l.pond.length && l.pondAt(u, v) < -0.06) return S.WATER; return l.sand.length && l.sandAt(u, v) < 0 ? S.SAND : S.GREEN; } return this.sdFair(x, z) < 0 ? S.FAIR : S.ROUGH; }
  slick(x, z) { const l = this.lane; return l.ice.length && l.iceAt(...this.local(l, x, z)) ? 0.3 : 1; } // つるつるの床は、転がりにくさが 3 割
  plant() {
    const T = (this.trees = []), cells = (this.cells = new Map()), A = rng(this.course.seed * 977 + 5 + this.from), K = THEMES[this.hole.theme].trees, n = Math.round(150 * (K.n ?? 1)); let k = 0;
    while (T.length < n && k++ < n * 40) { const x = lerp(this.x0 + 3, this.x1 - 3, A()), z = lerp(this.z0 + 3, this.z1 - 3, A()); if (this.sdFair(x, z) < 2.5) continue; const pine = noise(x / 25, z / 25, 9) + A() * 0.9 > K.mix, q = pine ? K.a : K.b, s = 0.6 + A() * 0.5, t = { x, z, y: this.height(x, z) - 0.15, pine, r: (pine ? 2.1 : 2.5) * s * q.r, h: (pine ? 9.5 : 6.6) * s * q.h, k: s, rot: A() * 6.28, tint: A() }; if (T.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + t.r) ** 2 * 0.5)) continue; T.push(t); const c = Math.floor(x / 10) + ',' + Math.floor(z / 10); (cells.get(c) || cells.set(c, []).get(c)).push(t); }
  }
  // ── 転がる球 ── かべではね返す・加速する床・土管。clock を渡さなければ、動くかべは無い（下見の線）
  touch(b, clock) {
    const l = this.lane; let [x, z] = this.local(l, b.x, b.z), vx = b.vx * l.s, vz = b.vz * l.s, hit = false; const back = (nx, nz, d, e, k, wx = 0, wz = 0) => { x -= nx * d; z -= nz * d; const vn = (vx - wx) * nx + (vz - wz) * nz; if (vn > 0) { vx -= (1 + e) * vn * nx; vz -= (1 + e) * vn * nz; if (vn > 0.12) b.events.push({ k, v: vn }); } hit = true; };
    for (const [cx, cz, hx, hz, a, f] of l.boost) if (box(x, z, [cx, cz, hx, hz, a]) < 0) { vx += Math.cos(a) * f * DT; vz += Math.sin(a) * f * DT; hit = true; if (b.fast !== cx) { b.fast = cx; b.events.push({ k: 'boost' }); } }
    for (const [cx, cz, ex, ez, a] of l.warp) if (Math.hypot(x - cx, z - cz) < 0.24) { const v = clamp(Math.hypot(vx, vz) * 0.7, 1.1, 2.2); x = ex + Math.cos(a) * 0.3; z = ez + Math.sin(a) * 0.3; vx = Math.cos(a) * v; vz = Math.sin(a) * v; b.events.push({ k: 'warp' }); hit = true; }
    for (const [cx, cz, r] of l.post) { const d = Math.hypot(x - cx, z - cz); if (d < r + R) back((cx - x) / (d || 1), (cz - z) / (d || 1), r + R - d, 0.92, 'post'); }
    if (clock != null) for (const m of l.moving(clock + b.t)) { const d = box(x, z, m.b); if (d < R) { const e = 1e-3, gx = box(x + e, z, m.b) - box(x - e, z, m.b), gz = box(x, z + e, m.b) - box(x, z - e, m.b), n = Math.hypot(gx, gz) || 1; back(-gx / n, -gz / n, R - d, 0.6, 'wall', ...(m.at ? m.at(x, z) : m.v)); } }
    for (const k of l.kick) { const d = box(x, z, k); if (d < R) { const e = 1e-3, gx = box(x + e, z, k) - box(x - e, z, k), gz = box(x, z + e, k) - box(x, z - e, k), n = Math.hypot(gx, gz) || 1; back(-gx / n, -gz / n, R - d, 0.94, 'post'); } } // はね返り板
    for (const [cx, cz, w, a, f] of l.hop) { const c = Math.cos(a), s = Math.sin(a), u = (x - cx) * c + (z - cz) * s, v = -(x - cx) * s + (z - cz) * c, go = vx * c + vz * s; if (!b.up && u > 0 && u < 0.2 && Math.abs(v) < w && go > 1.2) { b.up = 0.01; b.uv = Math.min(f, go * 0.75); b.events.push({ k: 'boost' }); } } // ジャンプ台
    const d = l.sd(x, z); if (d > -R) { const e = 1e-3, gx = l.sd(x + e, z) - l.sd(x - e, z), gz = l.sd(x, z + e) - l.sd(x, z - e), n = Math.hypot(gx, gz) || 1; back(gx / n, gz / n, d + R, 0.68, 'wall'); }
    if (hit) { [b.x, b.z] = this.world(l, x, z); b.vx = vx * l.s; b.vz = vz * l.s; if (Math.hypot(vx, vz) < 0.2) b.held = (b.held || 0) + 1; else b.held = 0; } // かべに寄りかかったら止める
  }
  // ── 道のり ── カップまで、道にそって何 m か（かべ・池をよける。土管は近道）
  field() {
    const l = this.lane; if (l.field) return l.field; const G = 0.2, [a, b, c, d] = l.bb, nx = Math.ceil((c - a) / G) + 1, nz = Math.ceil((d - b) / G) + 1, D = new Float32Array(nx * nz).fill(1e9), ok = new Uint8Array(nx * nz), id = (x, z) => clamp(Math.round((x - a) / G), 0, nx - 1) * nz + clamp(Math.round((z - b) / G), 0, nz - 1); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = a + i * G, z = b + j * G; ok[i * nz + j] = l.sd(x, z) < -0.09 && l.pondAt(x, z) > 0.12 ? 1 : 0; }
    let Q = [id(...l.h.pin)]; D[Q[0]] = 0; ok[Q[0]] = 1; const jump = new Map(); for (const [wx, wz, ex, ez] of l.warp) jump.set(id(ex + 0.3, ez), id(wx, wz)); for (const [hx, hz, , t] of l.hop) { const cx = Math.cos(t), cz = Math.sin(t); let u = 0.4, wet = false; while (u < 5 && !(wet && l.pondAt(hx + cx * u, hz + cz * u) > 0.3)) { if (l.pondAt(hx + cx * u, hz + cz * u) < 0) wet = true; u += 0.1; } if (wet && u < 5) jump.set(id(hx + cx * u, hz + cz * u), id(hx, hz)); } // ジャンプ台は、池の向こうへつながる
    while (Q.length) { const N = []; for (const k of Q) { const i = Math.floor(k / nz), j = k % nz, put = (q, w) => { if (D[k] + w < D[q] - 1e-6) { D[q] = D[k] + w; N.push(q); } }; for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) if ((p || q) && i + p >= 0 && i + p < nx && j + q >= 0 && j + q < nz && ok[(i + p) * nz + j + q]) put((i + p) * nz + j + q, Math.hypot(p, q) * G); if (jump.has(k)) { ok[jump.get(k)] = 1; put(jump.get(k), 0.1); } } Q = N; }
    return (l.field = { G, a, b, nx, nz, D });
  }
  way(x, z) { const f = this.field(), [u, v] = this.local(this.lane, x, z), i = clamp(Math.round((u - f.a) / f.G), 0, f.nx - 1), j = clamp(Math.round((v - f.b) / f.G), 0, f.nz - 1); let m = 1e9; for (let p = -2; p <= 2; p++) for (let q = -2; q <= 2; q++) { const I = i + p, J = j + q; if (I < 0 || J < 0 || I >= f.nx || J >= f.nz) continue; m = Math.min(m, f.D[I * f.nz + J] + Math.hypot(u - f.a - I * f.G, v - f.b - J * f.G)); } return m; }
  // 最初に向く所: 道のりをたどって、まっすぐ見通せるいちばん先
  guide(p) {
    const f = this.field(), l = this.lane, [u, v] = this.local(l, p.x, p.z); let i = clamp(Math.round((u - f.a) / f.G), 0, f.nx - 1), j = clamp(Math.round((v - f.b) / f.G), 0, f.nz - 1), best = l.h.pin; const see = (x, z) => { const n = Math.ceil(Math.hypot(x - u, z - v) / 0.1); for (let k = 1; k <= n; k++) { const X = u + ((x - u) * k) / n, Z = v + ((z - v) * k) / n; if (l.sd(X, Z) > -0.07 || l.pondAt(X, Z) < 0.08) return false; } return true; }; if (see(...l.h.pin)) { const [x, z] = this.world(l, ...l.h.pin); return { x, z }; }
    for (let n = 0; n < 300; n++) { let b = null, m = f.D[i * f.nz + j]; for (let p2 = -1; p2 <= 1; p2++) for (let q = -1; q <= 1; q++) { const I = i + p2, J = j + q; if (I < 0 || J < 0 || I >= f.nx || J >= f.nz) continue; const d = f.D[I * f.nz + J]; if (d < m) { m = d; b = [I, J]; } } if (!b) break; [i, j] = b; const x = f.a + i * f.G, z = f.b + j * f.G; if (see(x, z)) best = [x, z]; else if (n > 3) break; } const [x, z] = this.world(l, ...best); return { x, z };
  }
}
