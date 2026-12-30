// コースのデータ。距離は m。+x がティーからグリーンの方向、+z が右。
//  line  : コースの中心線 [x, z, 高さ, フェアウェイの半分の幅]（幅 0 はフェアウェイなし）
//  water : [中心x, 中心z, 半径x, 半径z, 向き, 水面の高さ]  bunkers: [x, z, 半径x, 半径z, 向き]
//  green : { x, z, rx, rz, h: 高さ, slope: [前後, 左右]（1m あたりの上り）, bumps: [x, z, 高さ, 広さ] }
//  2 番からは mk() に短く書く。ティーは (0,0)。
//  mk(番号, 名前, パー, 種, ティーの高さ, [[x, z, 高さ, 幅]…途中の点], [グリーンx, z, 高さ, 半径x, 半径z, 前後の傾き, 左右の傾き], { water, bunkers, wind, trees })
import { PUTTS } from './putts.js';
import { ROUTES1 } from './routes1.js';
import { ROUTES2 } from './routes2.js';
import { ROUTES3 } from './routes3.js';
import { builder } from './maker.js';
import { dressGreens } from './greens.js';
import { THEMES } from './themes.js';
function mk(no, name, par, seed, h, mid, [x, z, gh, rx, rz, sx, sz], o = {}) {
  const e = seed % 3;
  return { no, name, par, seed, ob: 74, wind: [0, o.wind ?? 6], line: [[-40, 0, h + 1, 0], [0, 0, h, 0], ...mid, [x - rx - 6, z, gh - 0.6, 7], [x, z, gh, 0], [x + 37, z, gh + 6, 0], [x + 92, z, gh + 20, 0]],
    tee: { x: 0, z: 0, h, rx: 7, rz: 4.5 }, green: { x, z, rx, rz, h: gh, slope: [sx * 0.85, sz * 0.85], bumps: [[x + rx * 0.35, z + rz * (e - 1) * 0.45, 0.15, 7], [x - rx * 0.45, z - rz * 0.4, 0.1, 6]] },
    pins: [[x + rx * 0.18, z - rz * 0.2], [x - rx * 0.3, z + rz * 0.3], [x + rx * 0.35, z + rz * 0.25]], water: o.water || [], bunkers: o.bunkers || [], trees: o.trees ?? Math.round(170 + x * 0.85) };
}
const make = (c, f) => { const flat = Math.abs(THEMES[c.theme]?.side ?? 1) < 0.5 || THEMES[c.theme]?.side < 0, holes = f(builder({ ...c, flat })); for (const h of holes) h.theme = c.theme; return { ...c, holes }; }; // 街などは、奥の土手を低くして遠くまで見せる。鳴る曲は、music:（なければコースの id）。public/audio/<名前>.mp3
// やまびこコースの 2 番から。ここは、やさしい曲がりから始める
const HILLS = ((hole) => [
  hole(2, 'とんびの谷', 3, 'S140', 22, 12, 'gf gl'),
  hole(3, '風見のまがり角', 4, 'S165 R45/80 S110', 14, 13, 'br:215 gl gr'),
  hole(4, 'そよ風の大草原', 5, 'S180 L30/130 S95 R35/130 S70', 8, 11, 'bl:205 br:310 gr', { wind: 8, w: 20 }),
  hole(5, 'すなばの小道', 4, 'S130 R40/90 S95', 17, 11, 'bl:175 br:195 bl:235 gf gr'),
  hole(6, 'かがみ池', 3, 'S120', 15, 10, 'pf gl gr'),
  hole(7, 'もみの木カーブ', 4, 'S130 L65/65 S125', 12, 12, 'wi br:195 t:215:-13 gr'),
  hole(8, 'たきくだり', 5, 'S185 R45/90 S185', 36, 11, 'cx:345 br:215 gl gr'),
  hole(9, '帰り道ののぼり坂', 4, 'S165 L35/90 S115', 6, 20, 'bl:200 gl gf'),
  hole(10, 'ひつじ雲の丘', 4, 'S160 R35/90 S100', 18, 12, 'br:190 gr', { y: '105:4:30' }),
  hole(11, 'やまびこ橋', 3, 'S158', 20, 13, 'cx:95 gl gr'),
  hole(12, 'へびの川', 5, 'S150 R45/90 S70 L50/90 S85', 16, 12, 'ck:165:250 bl:210 br:330 gl'),
  hole(13, 'ひとっとび', 4, 'S110 R75/50 S95', 24, 12, 'mt:9 bl:165 gb', { tip: '右ドッグレッグ・山をこえれば、ひとっとび' }),
  hole(14, 'ながれ星', 4, 'S175 L40/90 S95', 26, 12, 'br:205 t:225:13 gl'),
  hole(15, '雲のかいだん', 4, 'S155 R40/80 S115', 8, 24, 'bl:195 br:240 gf'),
  hole(16, 'ふたごの池', 4, 'S140 L55/75 S105', 16, 11, 'cp:0.75 pr:245:0.8 br:180 gl'),
  hole(17, 'がけの上から', 3, 'S150', 42, 14, 'pg:1 gl gf'),
  hole(18, '夕やけのゴール', 5, 'S140 R70/75 S95 L50/80 S95', 26, 13, 'wi br:205 pl:350:0.9 gl gr sg:1'),
])(builder({ seed: 90, w: 17.5, wind: 6 })).map((h) => ({ ...h, theme: 'mountain' }));
export const COURSES = [{
  id: 'yama', music: 'back', name: 'やまびこコース', theme: 'mountain', level: 1, place: '高原の山あい', note: '山にかこまれた、いちばん遊びやすいコース。打ち下ろしが気持ちいい', holes: [{
    no: 1, name: '見おろしの池', par: 4, seed: 7, ob: 74, wind: [0, 6],
    line: [[-40, 0, 27, 0], [0, 0, 26, 0], [40, 1, 21, 0], [75, 3, 15.5, 13], [120, 8, 10.5, 17], [170, 9, 8, 19], [208, 6, 7.4, 17], [240, 6, 7.6, 13], [272, 15, 7.2, 7], [290, 5, 11, 8], [308, -4, 13.5, 0], [345, -6, 19, 0], [400, -6, 34, 0]],
    tee: { x: 0, z: 0, h: 26, rx: 7, rz: 4.5 },
    green: { x: 308, z: -4, rx: 14.5, rz: 12, h: 13.4, slope: [0.026, -0.016], bumps: [[313, 2, 0.32, 6], [301, -10, 0.16, 5]] },
    pins: [[311, -6], [304, 0], [314, 1]],
    water: [[269, -9, 12.5, 25, 0.1, 5.4]],
    bunkers: [[292, 12, 6, 4, 0.5], [313, -21, 7, 3.6, 0.2], [176, 31, 8, 4.5, -0.3], [186, -15, 6, 4, 0.4], [326, 8, 4.5, 5, 0]],
    trees: 430,
  },
  ...HILLS],
}, ...[...ROUTES1, ...ROUTES2, ...ROUTES3].map((m) => make(...m))].sort((a, b) => a.level - b.level);
for (const h of COURSES.find((c) => c.id === 'yama').holes) h.theme = 'mountain';
for (const c of COURSES) dressGreens(c.id, c.holes); // グリーンの形とうねり
export const courseOf = (id) => COURSES.find((c) => c.id === id) || PUTTS.find((c) => c.id === id) || COURSES[0];
export const yardsOf = (h) => Math.round((h.len ?? Math.hypot(h.green.x, h.green.z)) / 0.9144);
// 練習場。ホールは 1 つ。何度打ってもよく、球は置いた所へ戻る
export const RANGE = { id: 'range', name: '練習場', theme: 'mountain', holes: [{ theme: 'mountain', ...mk(0, '練習場', 4, 5, 9, [[30, 0, 8, 26], [110, 0, 8, 34], [190, 0, 8, 34]], [250, 0, 9, 17, 15, 0.018, 0.012], { wind: 0, bunkers: [[228, 20, 7, 4.5, 0.2]], trees: 260 }) }] };
// 遊ぶ長さ。holes はホールの番号
export const seq = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export const PLANS = { h3: { name: '3ホール', note: 'さくっと', holes: [1, 2, 6] }, f9: { name: '前半9ホール', note: '1〜9番', holes: seq(1, 9) }, b9: { name: '後半9ホール', note: '10〜18番', holes: seq(10, 18) }, r18: { name: '18ホール', note: '通しで', holes: seq(1, 18) } };
// 途中でやめても続けられる遊び方の、回るホール（パターゴルフは、コース選びの画面には出さない）
export const PLAN_OF = { ...PLANS, putt: { name: '前半9ホール', holes: seq(1, 9) }, puttb: { name: '後半9ホール', holes: seq(10, 18) }, putt18: { name: '18ホール', holes: seq(1, 18), parts: ['putt', 'puttb'] } };
// 1 回のラウンドで記録になるもの（[長さ, 打数]）。parts があれば、その中の前半・後半も別々に数える
export const tallies = (kind, scores) => { const P = PLAN_OF[kind], sum = (k) => PLAN_OF[k].holes.reduce((a, n) => a + scores[P.holes.indexOf(n)], 0); return [...(P.parts || []), kind].map((k) => [k, sum(k)]); };
