// クラブの一覧。1 行足せばクラブが増える。
//  yd     : 平らなフェアウェイで 100% のとき、転がって止まるまでの距離（ヤード）。画面に出る数字と同じ。初速はここから自動で決まる
//  launch : 打ち出しの角度（度） / spin : 逆回転の強さ（大きいほど止まる）
//  model  : 見た目と振り方（driver / iron / putter / fuwa … core/clubspec.js） / colors : 色
//  drag   : 空気抵抗の倍率（省略 1）。yd が 1000 を超えるようなネタクラブは 0.1 くらいにする
//  special: 名前つきの特別なクラブ。専用の形（model … core/specials.js）と説明を持ち、price（コイン）でお店に並ぶ。kind は、もとになるふつうのクラブの id。買ったら、バッグ（14 本まで。bag.js）に装備して使う
//    wood: ウッドの仲間 / width: ナイスの幅の倍率 / miss: ずれたときの曲がりの倍率 / rough: ラフでの負けにくさ / sand: 砂で出る飛距離の割合
//    物理に効くくせ（wind cut skip hop run cup guide coin）と、あとから足した 143 本は clubs2.js・clubs3.js
//    sound: 打ったときに重なる音（audio.js） / fx: ナイスショットの線と火花の色
import { CLUBS2 } from './clubs2.js';
const wood = (c, t) => ({ head: c, trim: t }), iron = (t) => ({ trim: t });
export const CLUB_LIST = [
  { id: 'rocket', kind: '1w', name: 'ロケットウッド', short: 'ロケ', model: 'rocket', wood: true, yd: 258, launch: 12.5, spin: 0.62, width: 0.6, miss: 1.5, special: true, price: 1200, sound: 'rocket', fx: ['#ff7a22', '#ffd840', '#ff4b45', '#ffffff'], note: 'とても遠くへ飛ぶ。タイミングはきびしく、ずれると大きく曲がる' },
  { id: 'fuwa', kind: '1w', name: 'ふわふわドライバー', short: 'ふわ', model: 'fuwa', yd: 235, launch: 15.5, spin: 0.72, special: true, price: 0, sound: 'fuwa', fx: ['#ff9ecc', '#ffffff', '#ffd6ec', '#8cd1ff'], note: '高く、ふんわり長く飛ぶ。風に流されやすい' },
  { id: 'kujira', kind: '1w', name: 'くじらドライバー', short: 'くじら', model: 'kujira', wood: true, yd: 236, launch: 11, spin: 0.5, drag: 0.85, special: true, price: 800, sound: 'kujira', fx: ['#4cb4ff', '#a9e8ff', '#ffffff', '#3f8fe8'], note: '低めで重い球。風に流されにくく、落ちてからよく転がる' },
  { id: '1w', name: 'ドライバー', short: '1W', model: 'driver', yd: 230, launch: 12, spin: 0.64 },
  { id: '3w', name: '3番ウッド', short: '3W', model: 'driver', yd: 210, launch: 13.5, spin: 0.68, colors: wood('#17807a', '#ffffff') },
  { id: '5w', name: '5番ウッド', short: '5W', model: 'driver', yd: 195, launch: 15, spin: 0.74, colors: wood('#a02d5c', '#ffffff') },
  { id: '4u', name: '4番ユーティリティ', short: '4U', model: 'driver', yd: 180, launch: 16, spin: 0.8, colors: wood('#3a3f4c', '#ff8a2b') },
  { id: '5u', name: '5番ユーティリティ', short: '5U', model: 'driver', yd: 170, launch: 17, spin: 0.85, colors: wood('#6a4fc0', '#ffd23c') },
  { id: '5i', name: '5番アイアン', short: '5I', model: 'iron', yd: 160, launch: 18, spin: 0.88, colors: iron('#1f74ff') },
  { id: '6i', name: '6番アイアン', short: '6I', model: 'iron', yd: 150, launch: 19, spin: 0.92, colors: iron('#23c4b2') },
  { id: '7i', name: '7番アイアン', short: '7I', model: 'iron', yd: 140, launch: 21, spin: 0.98, colors: iron('#23c4b2') },
  { id: '8i', name: '8番アイアン', short: '8I', model: 'iron', yd: 130, launch: 23.5, spin: 1.03, colors: iron('#8fd14f') },
  { id: '9i', name: '9番アイアン', short: '9I', model: 'iron', yd: 120, launch: 26, spin: 1.1, colors: iron('#8fd14f') },
  { id: 'pw', name: 'ピッチングウェッジ', short: 'PW', model: 'iron', yd: 110, launch: 29, spin: 1.18, colors: iron('#ffd23c') },
  { id: 'aw', name: 'アプローチウェッジ', short: 'AW', model: 'iron', yd: 95, launch: 33, spin: 1.28, colors: iron('#ff8a2b') },
  { id: 'sw', name: 'サンドウェッジ', short: 'SW', model: 'iron', yd: 80, launch: 40, spin: 1.4, sand: 0.92, colors: iron('#ff4f5e') },
  { id: 'neko', kind: '6i', name: 'にくきゅうアイアン', short: 'にく球', model: 'neko', yd: 150, launch: 19.5, spin: 0.96, width: 1.4, miss: 0.55, rough: 1.8, special: true, price: 700, sound: 'neko', fx: ['#ff8fab', '#ffd9a8', '#ffffff', '#ffc93c'], note: 'タイミングが広く、ずれても曲がりにくい。ラフにも強い' },
  { id: 'ichigo', kind: 'aw', name: 'いちごウェッジ', short: 'いちご', model: 'ichigo', yd: 92, launch: 41, spin: 2.0, special: true, price: 600, sound: 'ichigo', fx: ['#ff4f6d', '#ffe28a', '#ffffff', '#5fd06a'], note: '高く上がり、落ちた所でぴたっと止まる' },
  { id: 'kame', kind: 'sw', name: 'かめさんサンド', short: 'かめ', model: 'kame', yd: 80, launch: 45, spin: 1.4, sand: 1, width: 1.2, special: true, price: 500, sound: 'kame', fx: ['#58c77a', '#f2dc8c', '#ffffff', '#a9dc6a'], note: 'バンカーからでも飛距離が落ちない' },
  { id: 'pt', name: 'パター', short: 'PT', model: 'putter', putter: true },
  { id: 'hiyoko', kind: 'pt', name: 'ひよこパター', short: 'ひよこ', model: 'hiyoko', putter: true, width: 1.3, miss: 0.4, special: true, price: 900, sound: 'hiyoko', fx: ['#ffe04a', '#ffffff', '#ff8a2b', '#fff6c9'], note: 'まっすぐ転がりやすい。タイミングがずれても、左右のぶれが小さい' },
  ...CLUBS2,
];
// お店とバッグの仲間分け。ふつうの 14 本が「種類」で、特別なクラブは kind に、もとになるクラブの id を持つ（種類ごとに 10 本、ドライバーは 20 本）
export const TYPES = { w: 'ウッド', i: 'アイアン', g: 'ウェッジ', p: 'パター' };
export const KINDS = { w: ['1w', '3w', '5w', '4u', '5u'], i: ['5i', '6i', '7i', '8i', '9i'], g: ['pw', 'aw', 'sw'], p: ['pt'] };
export const kindOf = (c) => c.kind || c.id, typeOf = (c) => Object.keys(KINDS).find((t) => KINDS[t].includes(kindOf(c)));
export const CLUB = Object.fromEntries(CLUB_LIST.map((c) => [c.id, c]));
Object.defineProperty(CLUB, '4i', { value: CLUB['4u'] }); // 前の版の「4番アイアン」。保存に残っていたら、4番ユーティリティとして読む（一覧には出ない）
// 得意なこと。くせの数字から、目立つものを 3 つまで選ぶ（お店のカードに出す）
export function strong(c) {
  const b = CLUB[kindOf(c)], L = [], a = (ok, t) => ok && L.push(t), n = (v, d = 1) => v ?? d;
  a(c.guide, '道すじが見える'); a(c.cup, 'カップが広い'); if (!c.putter) { a(c.yd >= b.yd * 1.045, `+${c.yd - b.yd}ヤード`); a(c.skip, `水の上で${c.skip}回はねる`); a(c.cut, '枝葉をぬける'); a(n(c.wind) <= 0.6, '風に強い'); a(n(c.sand, 0) >= 0.95 && b.id !== 'sw', '砂に強い'); a(b.id === 'sw' && c.sand > 1, '砂で飛ぶ'); a(n(c.rough) >= 1.8, 'ラフに強い'); a(n(c.hop) >= 1.4, 'よく弾む'); a(n(c.run) <= 0.8, 'よく転がる'); a(n(c.hop) <= 0.6, 'ぴたっと止まる'); a(c.spin >= b.spin * 1.4, '強い回転'); a(c.launch >= b.launch + 4, '高く上がる'); }
  a(c.coin, `コイン+${c.coin}`); a(n(c.miss) <= 0.5, '曲がらない'); a(n(c.width) >= 1.3, 'タイミングが広い'); a(!L.length && n(c.drag) < 1, '重い球'); a(!L.length && c.launch > b.launch + 2, '高く上がる'); a(!L.length, 'やさしい'); return L.slice(0, 3);
}
export const PUTT_RANGES = [5, 10, 20, 35, 60]; // パターの目盛り（ヤード）。距離に合うものを自動で選ぶ
