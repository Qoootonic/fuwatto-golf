// 「どのクラブで・どの強さで・どれだけずれて打ったか」を打ち出しに直す。予測と、おすすめの強さ・補正もここ
import { launch, speedFor, rollSpeed, GROUND, YD, Sim } from './physics.js';
import { S } from './terrain.js';
import { CLUB_LIST, CLUB, PUTT_RANGES } from './data/clubs.js';
import { clamp } from '../core/math.js';
// s: { club, power 0..1, err -1..1(+で右), dir, top(-1 逆回転 .. 1 順回転), curve(-1 左 .. 1 右), range(パター, ヤード) }
export function shoot(terrain, from, s, eff = {}) {
  const c = CLUB[s.club], e = (s.err || 0) * (c.miss ?? 1), a = Math.abs(e); if (c.putter) return launch(from, { speed: rollSpeed(s.power * s.range * YD), up: 0, dir: s.dir + e * 0.045, putt: true, k: c });
  const lie = lieOf(terrain, from, c, eff), g = terrain.grad(from.x, from.z), along = g[0] * Math.cos(s.dir) + g[1] * Math.sin(s.dir), across = -g[0] * Math.sin(s.dir) + g[1] * Math.cos(s.dir), miss = a > 0.6 ? 1 - (a - 0.6) * 0.5 : 1;
  const tee = terrain.surface(from.x, from.z) === S.TEE, up = ((c.launch * (1 - 0.12 * (s.top || 0))) * Math.PI) / 180 + (tee ? 0 : clamp(along, -0.35, 0.35) * 0.45); // 上り坂では高く、下り坂では低く出る
  return launch(from, { speed: speedFor(c, s.power * lie * miss * (eff.power ?? 1)), up: Math.max(0.03, up), dir: s.dir + e * 0.05, back: (c.spin - (s.top || 0) * 0.55) * (eff.spin ?? 1), side: (s.curve || 0) * 0.9 + e * 1.5 + (tee ? 0 : clamp(across, -0.4, 0.4) * 0.9), drag: c.drag ?? 1, k: kOf(s.club, eff.gel) });
}
// クラブのくせ。gel はピタッとジェル（弾まず、すぐ止まる）
export const kOf = (id, gel) => { const c = CLUB[id]; return gel ? { ...c, hop: 0.25, run: 2.6 } : c; };
// リプレイ用に、打ち出しの瞬間を数だけの形で残す / もとに戻す
export const snap = (b) => { const { k, events, ...q } = b; void k; void events; return q; };
export const revive = (q, id, gel) => ({ ...q, k: kOf(id, gel), events: [] });
export function lieOf(terrain, p, c, eff = {}) { const s = terrain.surface(p.x, p.z); let k = GROUND[s].lie; if (s === S.SAND && c.sand) k = c.sand; if (s === S.ROUGH) k = 1 - (1 - k) / ((eff.rough ?? 1) * (c.rough ?? 1)); if ((c.model === 'driver' || c.wood) && s !== S.TEE && s !== S.FAIR) k -= 0.05; return k; }
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// up: カップまでの上り(m)。段を上がるには、その分だけ強さがいる
export const puttRange = (d, up = 0) => PUTT_RANGES.find((r) => r * YD > d * 1.25 + Math.max(0, up - 0.1) * 13) || PUTT_RANGES.at(-1);
// 風で流される分だけ向きをずらし、狙った線の上に落とす
export function windFix(terrain, wind, pin, from, s, eff) { if (CLUB[s.club].putter) return 0; const sim = new Sim(terrain, { wind, pin }); let f = 0; for (let i = 0; i < 4; i++) { const b = sim.run(shoot(terrain, from, { ...s, dir: s.dir + f }, eff), null, 6, 'land'), q = b.land || b, off = Math.atan2(q.z - from.z, q.x - from.x) - s.dir; if (Math.abs(off) < 0.002) break; f = clamp(f - off, -0.6, 0.6); } return f; }
// 目標までの距離に合う強さ（届かなければ 1）
export function powerFor(terrain, wind, from, s, goal, eff, { stopAt = true, fix = false } = {}) {
  const sim = new Sim(terrain, { wind }), c = CLUB[s.club], D = dist(from, goal), cd = Math.cos(s.dir), sd = Math.sin(s.dir), get = (p) => { const q = { ...s, power: p }; if (fix) q.dir += windFix(terrain, wind, null, from, q, eff); const b = sim.run(shoot(terrain, from, q, eff), null, 6, stopAt ? null : 'land'), e = (!stopAt && b.land) || b; return (e.x - from.x) * cd + (e.z - from.z) * sd; };
  let a = 0.02, z = 1; const goalD = D + (c.putter ? 0.25 : 0); if (get(1) < goalD) return 1; for (let i = 0; i < 9; i++) { const m = (a + z) / 2; get(m) < goalD ? (a = m) : (z = m); } return (a + z) / 2;
}
// パターゴルフの、いちばんカップに近づく強さ（かべのはね返りも入れて、ためし打ちで探す。動くかべは入れない）
export function gardenPower(T, from, s, pin, eff) {
  const sim = new Sim(T, { pin: [pin.x, pin.z] }), get = (p) => { const b = sim.run(shoot(T, from, { ...s, power: p }, eff)); return b.holed ? -1 : b.end === S.WATER ? 99 : T.way(b.x, b.z); }; let best = 1, v = 1e9; const lo = [], one = (p) => { const q = get(p); if (q === -1) lo.push(p); if (q < v - 1e-3) { v = q; best = p; } }; for (let i = 1; i <= 14; i++) one(i / 14); const m = best; for (const k of [-0.05, -0.034, -0.017, 0.017, 0.034, 0.05]) if (m + k > 0.02 && m + k <= 1) one(m + k); return lo.length ? lo.reduce((a, b) => a + b) / lo.length : best;
}
// 距離だけで選ぶ（アシストあり・なし）
export function clubByDistance(terrain, from, pin0) { const g = aimPoint(terrain, from, pin0), pin = dist(g, pin0) > 25 ? g : pin0; const s = terrain.surface(from.x, from.z), d = (dist(from, pin) + (terrain.height(pin.x, pin.z) - terrain.height(from.x, from.z)) * 1.1) / YD; if (s === S.GREEN) return 'pt'; // 打ち上げは遠く、打ち下ろしは近く見る
  const L = CLUB_LIST.filter((c) => !c.putter && !c.special); if (s === S.TEE && d > 190) return '1w'; const ok = L.filter((c) => c.yd * lieOf(terrain, from, c) >= d * 0.97 && !(c.model === 'driver' && s === S.SAND)); return (ok.at(-1) || L.find((c) => (s === S.TEE || s === S.FAIR ? true : c.model !== 'driver')) || L[0]).id; }
// 実際に飛ばしてみて選ぶ（初心者モード）。池・OB・バンカーを避け、ピンにいちばん近づくものを選ぶ
export function clubBySim(terrain, wind, from, pin0, dir, eff) {
  const g = aimPoint(terrain, from, pin0), lay = dist(g, pin0) > 25 && Math.abs(Math.atan2(Math.sin(dir - Math.atan2(g.z - from.z, g.x - from.x)), Math.cos(dir - Math.atan2(g.z - from.z, g.x - from.x)))) < 0.05, pin = lay ? g : pin0; const s = terrain.surface(from.x, from.z); if (s === S.GREEN) return { club: 'pt', power: null }; let best = null; const sim = new Sim(terrain, { wind });
  for (const c of CLUB_LIST) { if (c.putter || c.special || (c.model === 'driver' && s === S.SAND)) continue; const q = { club: c.id, dir, power: 1 }; if (c.id !== 'sw') { const b = sim.run(shoot(terrain, from, { ...q, power: 0.6 }, eff), null, 6); if ((b.x - from.x) * Math.cos(dir) + (b.z - from.z) * Math.sin(dir) >= dist(from, pin)) continue; } // 6 割でも越えるクラブは調べない
    q.power = powerFor(terrain, wind, from, q, pin, eff); if (q.power < 0.6 && c.id !== 'sw') continue; q.dir += windFix(terrain, wind, null, from, q, eff);
    for (const p of q.power < 1 ? [q.power] : [1, 0.9]) { const b = sim.run(shoot(terrain, from, { ...q, power: p }, eff)), bad = b.end === S.WATER || b.end === S.OB ? 200 : b.end === S.SAND ? 25 : b.end === S.ROUGH ? 6 : 0, v0 = dist(b, pin) + bad - p * 6; if (best && v0 >= best.v) continue; const v = v0 + (!bad && terrain.wet ? (terrain.hole.deep ? [[0.94, 0.25], [1.03, -0.25]] : [[1, 0.25], [1, -0.25]]).filter(([k, err]) => [S.WATER, S.OB].includes(sim.run(shoot(terrain, from, { ...q, power: Math.min(1.04, p * k), err }, eff)).end)).length * (terrain.hole.deep ? 120 : 70) : 0); /* 池や谷は、少しのミスでも入らないときだけ狙う */ if (!best || v < best.v) best = { club: c.id, power: p, v }; } }
  return best || { club: 'sw', power: 0.3 };
}
// 最初に向く所。1 打で届かない・まっすぐだと林に入るホールでは、コースの中心線の上を狙う
// 旗が池やがけに近いときは、グリーンのまん中よりを狙う
function safe(T, pin) { const G = T.hole.green; if (!T.hole.water.length || T.hole.id === 'range') return pin; const d = T.sdWater(pin.x, pin.z)[0], k = clamp((19 - d) / 12, 0, 0.75); return k ? { x: pin.x + (G.x - pin.x) * k, z: pin.z + (G.z - pin.z) * k } : pin; }
// from から q へまっすぐ打つとき、道の両わきの林に入らずに通れるか（tol: フェアウェイの端から何 m まで許すか）
function open1(T, from, q, tol) { const d = dist(from, q), n = Math.ceil(d / 7); for (let i = 2; i < n; i++) { const t = i / n, p = T.path.near(from.x + (q.x - from.x) * t, from.z + (q.z - from.z) * t); if (p.S > 0 && Math.abs(p.D) > Math.max(T.wd(p.S), 7) + tol) return false; } return true; }
export function aimPoint(terrain, from, pin, reach = 200) {
  if (terrain.putt) return terrain.guide(from); const T = terrain, d = dist(from, pin), s = T.surface(from.x, from.z); if (s === S.GREEN) return pin; if (s === S.TEE && reach === 200) reach = 224; /* ティーからは、ドライバーで届く先まで見る */ if (d < reach * YD * 1.1 && (d < 95 || T.hole.par === 3 || open1(T, from, pin, 11))) return safe(T, pin);
  // 道の上で、まっすぐ見通せて、球が止まれる、いちばん先
  const r = Math.min(reach * YD * 1.06, Math.max(60, d > reach * YD * 1.1 ? d - 45 : 999)), s0 = T.path.near(from.x, from.z).S, off = Math.abs(T.path.D); let best = null, bv = -1e9; for (let u = Math.max(s0 + 30, 60); u < T.SG - 12; u += 4) { const [x, z] = T.on(u), q = { x, z }, l = dist(from, q); if (l > r) { if (u > s0 + r * 1.6) break; continue; } if (l < 45 || T.wd(u) < 5) continue; if (!open1(T, from, q, Math.max(6, Math.min(16, off)))) continue;
    const w = T.sdWater(x, z)[0], e = 14 / l, over = T.sdFair(x + (x - from.x) * e, z + (z - from.z) * e), sand = T.sdBunk(x, z), tree = (T.hole.keys || []).some((k) => { const t = ((k[0] - from.x) * (x - from.x) + (k[1] - from.z) * (z - from.z)) / (l * l); return t > 0.3 && t < 1.02 && Math.abs((k[0] - from.x) * (z - from.z) - (k[1] - from.z) * (x - from.x)) / l < 3.5; }); const v = u - (w < 20 ? (20 - w) * 7 : 0) - (sand < 5 ? (5 - sand) * 5 : 0) - Math.max(0, over + 3) * 2.2 - (tree ? 18 : 0); if (v > bv) { bv = v; best = q; } }
  if (best) return best; if (d < reach * YD * 1.1) return safe(T, pin); const g = Math.min(T.SG - 20, s0 + 110), [x, z] = T.on(g); return { x, z };
}
// 池に入ったあとに置く所: 入る前に最後に陸の上だった所（d）から、少しずつ手前へさがして、打てる平らな所
export function dropAt(T, from, d) { const dx = from.x - d.x, dz = from.z - d.z, l = Math.hypot(dx, dz) || 1; for (let k = 2; k < l; k += 1) { const x = d.x + (dx / l) * k, z = d.z + (dz / l) * k, s = T.surface(x, z), g = T.grad(x, z); if ([S.FAIR, S.SEMI, S.ROUGH, S.TEE].includes(s) && Math.hypot(...g) < 0.35 && !(T.cells.get(Math.floor(x / 10) + ',' + Math.floor(z / 10)) || []).some((t) => Math.hypot(t.x - x, t.z - z) < t.r)) return { x, z }; } return { x: from.x, z: from.z }; }
// コンピューターの 1 打。skill: { err: 向きのずれ, pow: 強さのずれ, wind: 風を読む割合 } / rnd: 0..1 の乱数
export function cpuShot(terrain, wind, from, pin, skill, rnd) {
  const g = () => (rnd() + rnd() + rnd()) / 1.5 - 1, d = dist(from, pin), green = terrain.surface(from.x, from.z) === S.GREEN, goal = aimPoint(terrain, from, pin), s = { club: green ? 'pt' : clubByDistance(terrain, from, pin), dir: Math.atan2(goal.z - from.z, goal.x - from.x), err: 0, range: puttRange(d, green ? terrain.height(pin.x, pin.z) - from.y : 0) };
  const w = wind.map((v) => v * skill.wind); s.power = powerFor(terrain, w, from, s, goal); s.dir += windFix(terrain, w, null, from, s); const sim = new Sim(terrain, { wind, pin: [pin.x, pin.z] });
  if (!green) for (const k of [0.9, 0.8, 0.7]) { const e = sim.run(shoot(terrain, from, s)).end; if (e !== S.WATER && e !== S.OB) break; s.power *= k; }
  s.power = clamp(s.power * (1 + g() * skill.pow * (green ? 0.8 : 1)), 0.02, 1); s.err = clamp(g() * skill.err * (green ? 0.45 : 1), -1, 1); return { s, b: sim.run(shoot(terrain, from, s)) };
}
