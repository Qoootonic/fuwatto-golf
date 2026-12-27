// クラブの一覧。1 行足せばクラブが増える。
//  yd     : 平らなフェアウェイで 100% のとき、転がって止まるまでの距離（ヤード）。画面に出る数字と同じ。初速はここから自動で決まる
//  launch : 打ち出しの角度（度） / spin : 逆回転の強さ（大きいほど止まる）
//  model  : 見た目と振り方（driver / iron / putter / fuwa … core/clubspec.js） / colors : 色
//  drag   : 空気抵抗の倍率（省略 1）。yd が 1000 を超えるようなネタクラブは 0.1 くらいにする
//  special: 名前つきの特別なクラブ。専用の形（model … core/specials.js）と説明を持ち、price（コイン）でお店に並ぶ。買うとバッグに入る
//    自動では選ばれない（パターだけは、バッグに入れるとふつうのパターの代わりになる）
//    wood: ウッドの仲間 / width: ナイスの幅の倍率 / miss: ずれたときの曲がりの倍率 / rough: ラフでの負けにくさ / sand: 砂で出る飛距離の割合
//    物理に効くくせ（wind cut skip hop run cup guide coin）と、あとから足した 43 本は clubs2.js
//    sound: 打ったときに重なる音（audio.js） / fx: ナイスショットの線と火花の色
import { CLUBS2 } from './clubs2.js';
const wood = (c, t) => ({ head: c, trim: t }), iron = (t) => ({ trim: t });
export const CLUB_LIST = [
  { id: 'rocket', name: 'ロケットウッド', short: 'ロケ', model: 'rocket', wood: true, yd: 258, launch: 12.5, spin: 0.62, width: 0.6, miss: 1.5, special: true, price: 1200, sound: 'rocket', fx: ['#ff7a22', '#ffd840', '#ff4b45', '#ffffff'], note: 'いちばん遠くへ飛ぶ。タイミングはきびしく、ずれると大きく曲がる' },
  { id: 'fuwa', name: 'ふわふわドライバー', short: 'ふわ', model: 'fuwa', yd: 242, launch: 15.5, spin: 0.72, special: true, price: 0, sound: 'fuwa', fx: ['#ff9ecc', '#ffffff', '#ffd6ec', '#8cd1ff'], note: '高く、ふんわり長く飛ぶ。風に流されやすい' },
  { id: 'kujira', name: 'くじらドライバー', short: 'くじら', model: 'kujira', wood: true, yd: 236, launch: 11, spin: 0.5, drag: 0.85, special: true, price: 800, sound: 'kujira', fx: ['#4cb4ff', '#a9e8ff', '#ffffff', '#3f8fe8'], note: '低めで重い球。風に流されにくく、落ちてからよく転がる' },
  { id: '1w', name: 'ドライバー', short: '1W', model: 'driver', yd: 230, launch: 12, spin: 0.64 },
  { id: '3w', name: '3番ウッド', short: '3W', model: 'driver', yd: 212, launch: 13.5, spin: 0.68, colors: wood('#17807a', '#ffffff') },
  { id: '5w', name: '5番ウッド', short: '5W', model: 'driver', yd: 195, launch: 15, spin: 0.74, colors: wood('#a02d5c', '#ffffff') },
  { id: '4i', name: '4番アイアン', short: '4I', model: 'iron', yd: 182, launch: 15.5, spin: 0.78, colors: iron('#1f74ff') },
  { id: '5i', name: '5番アイアン', short: '5I', model: 'iron', yd: 170, launch: 17, spin: 0.84, colors: iron('#1f74ff') },
  { id: '6i', name: '6番アイアン', short: '6I', model: 'iron', yd: 158, launch: 18.5, spin: 0.9, colors: iron('#23c4b2') },
  { id: '7i', name: '7番アイアン', short: '7I', model: 'iron', yd: 146, launch: 20.5, spin: 0.96, colors: iron('#23c4b2') },
  { id: 'neko', name: 'にくきゅうアイアン', short: 'にく球', model: 'neko', yd: 151, launch: 19.5, spin: 0.96, width: 1.4, miss: 0.55, rough: 1.8, special: true, price: 700, sound: 'neko', fx: ['#ff8fab', '#ffd9a8', '#ffffff', '#ffc93c'], note: 'タイミングが広く、ずれても曲がりにくい。ラフにも強い' },
  { id: '8i', name: '8番アイアン', short: '8I', model: 'iron', yd: 133, launch: 23, spin: 1.02, colors: iron('#8fd14f') },
  { id: '9i', name: '9番アイアン', short: '9I', model: 'iron', yd: 119, launch: 26, spin: 1.1, colors: iron('#8fd14f') },
  { id: 'pw', name: 'ピッチングウェッジ', short: 'PW', model: 'iron', yd: 103, launch: 30, spin: 1.2, colors: iron('#ffd23c') },
  { id: 'aw', name: 'アプローチウェッジ', short: 'AW', model: 'iron', yd: 84, launch: 35, spin: 1.3, colors: iron('#ff8a2b') },
  { id: 'ichigo', name: 'いちごウェッジ', short: 'いちご', model: 'ichigo', yd: 74, launch: 41, spin: 2.0, special: true, price: 600, sound: 'ichigo', fx: ['#ff4f6d', '#ffe28a', '#ffffff', '#5fd06a'], note: '高く上がり、落ちた所でぴたっと止まる' },
  { id: 'kame', name: 'かめさんサンド', short: 'かめ', model: 'kame', yd: 64, launch: 45, spin: 1.4, sand: 1, width: 1.2, special: true, price: 500, sound: 'kame', fx: ['#58c77a', '#f2dc8c', '#ffffff', '#a9dc6a'], note: 'バンカーからでも飛距離が落ちない' },
  { id: 'sw', name: 'サンドウェッジ', short: 'SW', model: 'iron', yd: 62, launch: 43, spin: 1.4, sand: 0.92, colors: iron('#ff4f5e') },
  { id: 'pt', name: 'パター', short: 'PT', model: 'putter', putter: true },
  { id: 'hiyoko', name: 'ひよこパター', short: 'ひよこ', model: 'hiyoko', putter: true, width: 1.3, miss: 0.4, special: true, price: 900, sound: 'hiyoko', fx: ['#ffe04a', '#ffffff', '#ff8a2b', '#fff6c9'], note: 'まっすぐ転がりやすい。タイミングがずれても、左右のぶれが小さい' },
  ...CLUBS2,
];
// お店とバッグの仲間分け
export const typeOf = (c) => c.type || (c.putter ? 'p' : c.wood || ['driver', 'fuwa'].includes(c.model) ? 'w' : c.yd > 105 ? 'i' : 'g');
export const TYPES = { w: 'ウッド', i: 'アイアン', g: 'ウェッジ', p: 'パター' }, BAG_MAX = 8; // バッグに入る特別なクラブの数
export const CLUB = Object.fromEntries(CLUB_LIST.map((c) => [c.id, c]));
export const PUTT_RANGES = [5, 10, 20, 35, 60]; // パターの目盛り（ヤード）。距離に合うものを自動で選ぶ
