// npm run check:clubs … 特別なクラブの数・形・絵・距離と、くせ（風・水の上ではねる・枝葉をぬける など）が本当に効くかを調べる
import { existsSync } from 'node:fs';
import { CLUB_LIST, CLUB, typeOf, TYPES } from '../../src/game/data/clubs.js';
import { SPECIALS } from '../../src/core/specials.js';
import { Sim, speedFor, YD } from '../../src/game/physics.js';
import { shoot } from '../../src/game/shot.js';
import { Terrain, S } from '../../src/game/terrain.js';
import { RANGE, COURSES } from '../../src/game/data/courses.js';
import { readFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname; let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) bad++; };
const L = CLUB_LIST.filter((c) => c.special), au = readFileSync(ROOT + 'src/game/audio.js', 'utf8');
ok(L.length === 50 && new Set(L.map((c) => c.id)).size === 50 && new Set(L.map((c) => c.name)).size === 50, `特別なクラブ ${L.length} 本（${Object.entries(TYPES).map(([k, n]) => n + L.filter((c) => typeOf(c) === k).length).join('・')}）`);
const miss = L.filter((c) => !existsSync(`${ROOT}public/thumbs/club_${c.model}.webp`) || (SPECIALS[c.model]?.file && !existsSync(`${ROOT}public/models/clubs/${c.model}.glb`)) || (c.model !== 'fuwa' && !SPECIALS[c.model]) || !new RegExp(`[ {,]${c.sound}: `).test(au)); ok(!miss.length, '形・絵・音がそろっている ' + miss.map((c) => c.id));
const T = new Terrain(RANGE.holes[0]), at = { x: 30, z: 0 }, hit = (c, o = {}, w = [0, 0]) => { const p = { ...at, y: T.height(at.x, at.z) + 0.0225 }; return new Sim(T, { wind: w }).run(shoot(T, p, { club: c, dir: 0, power: 1, err: 0, top: 0, curve: 0, range: 20, ...o })); };
let far = 0; for (const c of L) if (!c.putter && !(speedFor(c, 1) > 5)) far++; ok(!far, '初速が決まる');
const side = (c, w) => Math.abs(hit(c, {}, w).z - hit(c).z); ok(side('ufo', [0, 5]) < 0.01 && side('kabuto', [0, 5]) < side('1w', [0, 5]) * 0.75 && side('chocho', [0, 5]) > side('6i', [0, 5]), `横風での流され方: UFO ${side('ufo', [0, 5]).toFixed(1)}m カブト ${side('kabuto', [0, 5]).toFixed(1)}m ドライバー ${side('1w', [0, 5]).toFixed(1)}m`);
const cv = (c) => { const q = T.cells; T.cells = new Map(); /* 木に当たると曲がりが分からないので、木なしでくらべる */ const v = Math.abs(hit(c, { err: 0.6 }).z - hit(c).z); T.cells = q; return v; }; ok(cv('robo') < cv('5i') * 0.4 && cv('densha') < cv('1w') * 0.5 && cv('dragon') > cv('1w') * 1.3, `ずれたときの曲がり: ロボ ${cv('robo').toFixed(1)}m 5番 ${cv('5i').toFixed(1)}m`);
const roll = (c) => { const b = hit(c); return Math.hypot(b.x - b.land.x, b.z - b.land.z); }; ok(roll('tako') < roll('7i') * 0.6 && roll('yuki') > roll('9i') * 1.8 && roll('penguin') > roll('5w') * 1.3, `転がり: たこ ${roll('tako').toFixed(1)}m ゆき ${roll('yuki').toFixed(1)}m 9番 ${roll('9i').toFixed(1)}m`);
// 池の上ではねる
{ const W = { wet: true, hole: { water: [[60, 0, 30, 60, 0, 0]] }, height: () => -2, grad: () => [0, 0], surface: (x) => (x > 5 && x < 95 ? S.WATER : S.FAIR), cells: new Map(), sdWater: (x) => [x > 5 && x < 95 ? -5 : 9, 0] }; const go = (c) => { const b = new Sim(W).run(shoot({ ...W, surface: () => S.FAIR }, { x: 0, y: 0.03, z: 0 }, { club: c, dir: 0, power: 0.75, err: 0 })); return b; }; const a = go('same'), b = go('aw'); ok(a.skips >= 2 && b.skips === 0 && b.end === S.WATER, `さめウェッジは水の上で ${a.skips} 回はね、ふつうのウェッジは池に入る`); }
// 枝葉
{ const H = COURSES[2].holes[3], F = new Terrain(H); let n = 0, m = 0; for (const t of F.trees.slice(0, 60)) { const p = { x: t.x - 24, z: t.z, y: F.height(t.x - 24, t.z) + 0.0225 }; for (const c of ['donguri', '4i']) { const b = new Sim(F).run(shoot(F, p, { club: c, dir: 0.02, power: 1, err: 0 })); if (c === 'donguri') n += b.x - p.x; else m += b.x - p.x; } } ok(n > m * 1.05, `林ごえ 60 回の平均: どんぐり ${(n / 60 / YD).toFixed(0)} ヤード（4番 ${(m / 60 / YD).toFixed(0)}）`); }
{ const c = CLUB.kaeru; ok(c.cup > 1 && CLUB.hon.guide, 'パターのくせがある'); }
console.log(bad ? `問題 ${bad} 件` : 'すべて合格'); process.exit(bad ? 1 : 0);
