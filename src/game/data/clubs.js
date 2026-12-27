// クラブの一覧。1 行足せばクラブが増える。
//  carry  : 平らな所で 100% のときに空中を飛ぶ距離（ヤード）。初速はここから自動で決まる
//  launch : 打ち出しの角度（度） / spin : 逆回転の強さ（大きいほど止まる）
//  model  : 見た目と振り方（driver / iron / putter / fuwa … core/clubspec.js） / colors : 色
//  drag   : 空気抵抗の倍率（省略 1）。carry が 1000 を超えるようなネタクラブは 0.1 くらいにする
//  special: 名前つきの特別なクラブ。自動では選ばれず、専用の形（model）と説明を持つ
const wood = (c, t) => ({ head: c, trim: t }), iron = (t) => ({ trim: t });
export const CLUB_LIST = [
  { id: 'fuwa', name: 'ふわふわドライバー', short: 'ふわ', model: 'fuwa', carry: 222, launch: 15, spin: 0.5, special: true, note: '高く、ふんわり長く飛ぶ。風に流されやすい' },
  { id: '1w', name: 'ドライバー', short: '1W', model: 'driver', carry: 208, launch: 12, spin: 0.42 },
  { id: '3w', name: '3番ウッド', short: '3W', model: 'driver', carry: 190, launch: 13.5, spin: 0.48, colors: wood('#17807a', '#ffffff') },
  { id: '5w', name: '5番ウッド', short: '5W', model: 'driver', carry: 176, launch: 15.5, spin: 0.55, colors: wood('#a02d5c', '#ffffff') },
  { id: '4i', name: '4番アイアン', short: '4I', model: 'iron', carry: 164, launch: 16, spin: 0.62, colors: iron('#1f74ff') },
  { id: '5i', name: '5番アイアン', short: '5I', model: 'iron', carry: 154, launch: 17.5, spin: 0.68, colors: iron('#1f74ff') },
  { id: '6i', name: '6番アイアン', short: '6I', model: 'iron', carry: 144, launch: 19.5, spin: 0.74, colors: iron('#23c4b2') },
  { id: '7i', name: '7番アイアン', short: '7I', model: 'iron', carry: 133, launch: 22, spin: 0.8, colors: iron('#23c4b2') },
  { id: '8i', name: '8番アイアン', short: '8I', model: 'iron', carry: 121, launch: 25, spin: 0.87, colors: iron('#8fd14f') },
  { id: '9i', name: '9番アイアン', short: '9I', model: 'iron', carry: 108, launch: 28.5, spin: 0.94, colors: iron('#8fd14f') },
  { id: 'pw', name: 'ピッチングウェッジ', short: 'PW', model: 'iron', carry: 93, launch: 33, spin: 1.02, colors: iron('#ffd23c') },
  { id: 'aw', name: 'アプローチウェッジ', short: 'AW', model: 'iron', carry: 76, launch: 38, spin: 1.1, colors: iron('#ff8a2b') },
  { id: 'sw', name: 'サンドウェッジ', short: 'SW', model: 'iron', carry: 58, launch: 45, spin: 1.18, sand: 0.92, colors: iron('#ff4f5e') },
  { id: 'pt', name: 'パター', short: 'PT', model: 'putter', putter: true },
];
export const CLUB = Object.fromEntries(CLUB_LIST.map((c) => [c.id, c]));
export const PUTT_RANGES = [5, 10, 20, 35, 60]; // パターの目盛り（ヤード）。距離に合うものを自動で選ぶ
