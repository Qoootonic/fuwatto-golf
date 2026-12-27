// クラブの一覧。1 行足せばクラブが増える。
//  carry  : 平らな所で 100% のときに空中を飛ぶ距離（ヤード）。初速はここから自動で決まる
//  launch : 打ち出しの角度（度） / spin : 逆回転の強さ（大きいほど止まる）
//  model  : 見た目と振り方（driver / iron / putter / fuwa … core/clubspec.js） / colors : 色
//  drag   : 空気抵抗の倍率（省略 1）。carry が 1000 を超えるようなネタクラブは 0.1 くらいにする
//  special: 名前つきの特別なクラブ。専用の形（model … core/specials.js）と説明を持ち、price（コイン）でお店に並ぶ。買うとバッグに入る
//    自動では選ばれない（パターだけは、バッグに入れるとふつうのパターの代わりになる）
//    wood: ウッドの仲間 / width: ナイスの幅の倍率 / miss: ずれたときの曲がりの倍率 / rough: ラフでの負けにくさ / sand: 砂で出る飛距離の割合
//    sound: 打ったときに重なる音（audio.js） / fx: ナイスショットの線と火花の色
const wood = (c, t) => ({ head: c, trim: t }), iron = (t) => ({ trim: t });
export const CLUB_LIST = [
  { id: 'rocket', name: 'ロケットウッド', short: 'ロケ', model: 'rocket', wood: true, carry: 236, launch: 12.5, spin: 0.4, width: 0.6, miss: 1.5, special: true, price: 1200, sound: 'rocket', fx: ['#ff7a22', '#ffd840', '#ff4b45', '#ffffff'], note: 'いちばん遠くへ飛ぶ。タイミングはきびしく、ずれると大きく曲がる' },
  { id: 'fuwa', name: 'ふわふわドライバー', short: 'ふわ', model: 'fuwa', carry: 222, launch: 15, spin: 0.5, special: true, price: 0, sound: 'fuwa', fx: ['#ff9ecc', '#ffffff', '#ffd6ec', '#8cd1ff'], note: '高く、ふんわり長く飛ぶ。風に流されやすい' },
  { id: 'kujira', name: 'くじらドライバー', short: 'くじら', model: 'kujira', wood: true, carry: 212, launch: 13, spin: 0.42, drag: 0.85, special: true, price: 800, sound: 'kujira', fx: ['#4cb4ff', '#a9e8ff', '#ffffff', '#3f8fe8'], note: '低めで重い球。風に流されにくく、落ちてからよく転がる' },
  { id: '1w', name: 'ドライバー', short: '1W', model: 'driver', carry: 208, launch: 12, spin: 0.42 },
  { id: '3w', name: '3番ウッド', short: '3W', model: 'driver', carry: 190, launch: 13.5, spin: 0.48, colors: wood('#17807a', '#ffffff') },
  { id: '5w', name: '5番ウッド', short: '5W', model: 'driver', carry: 176, launch: 15.5, spin: 0.55, colors: wood('#a02d5c', '#ffffff') },
  { id: '4i', name: '4番アイアン', short: '4I', model: 'iron', carry: 164, launch: 16, spin: 0.62, colors: iron('#1f74ff') },
  { id: '5i', name: '5番アイアン', short: '5I', model: 'iron', carry: 154, launch: 17.5, spin: 0.68, colors: iron('#1f74ff') },
  { id: '6i', name: '6番アイアン', short: '6I', model: 'iron', carry: 144, launch: 19.5, spin: 0.74, colors: iron('#23c4b2') },
  { id: '7i', name: '7番アイアン', short: '7I', model: 'iron', carry: 133, launch: 22, spin: 0.8, colors: iron('#23c4b2') },
  { id: 'neko', name: 'にくきゅうアイアン', short: 'にく球', model: 'neko', carry: 138, launch: 21, spin: 0.8, width: 1.4, miss: 0.55, rough: 1.8, special: true, price: 700, sound: 'neko', fx: ['#ff8fab', '#ffd9a8', '#ffffff', '#ffc93c'], note: 'タイミングが広く、ずれても曲がりにくい。ラフにも強い' },
  { id: '8i', name: '8番アイアン', short: '8I', model: 'iron', carry: 121, launch: 25, spin: 0.87, colors: iron('#8fd14f') },
  { id: '9i', name: '9番アイアン', short: '9I', model: 'iron', carry: 108, launch: 28.5, spin: 0.94, colors: iron('#8fd14f') },
  { id: 'pw', name: 'ピッチングウェッジ', short: 'PW', model: 'iron', carry: 93, launch: 33, spin: 1.02, colors: iron('#ffd23c') },
  { id: 'aw', name: 'アプローチウェッジ', short: 'AW', model: 'iron', carry: 76, launch: 38, spin: 1.1, colors: iron('#ff8a2b') },
  { id: 'ichigo', name: 'いちごウェッジ', short: 'いちご', model: 'ichigo', carry: 68, launch: 44, spin: 1.75, special: true, price: 600, sound: 'ichigo', fx: ['#ff4f6d', '#ffe28a', '#ffffff', '#5fd06a'], note: '高く上がり、落ちた所でぴたっと止まる' },
  { id: 'kame', name: 'かめさんサンド', short: 'かめ', model: 'kame', carry: 60, launch: 47, spin: 1.2, sand: 1, width: 1.2, special: true, price: 500, sound: 'kame', fx: ['#58c77a', '#f2dc8c', '#ffffff', '#a9dc6a'], note: 'バンカーからでも飛距離が落ちない' },
  { id: 'sw', name: 'サンドウェッジ', short: 'SW', model: 'iron', carry: 58, launch: 45, spin: 1.18, sand: 0.92, colors: iron('#ff4f5e') },
  { id: 'pt', name: 'パター', short: 'PT', model: 'putter', putter: true },
  { id: 'hiyoko', name: 'ひよこパター', short: 'ひよこ', model: 'hiyoko', putter: true, width: 1.3, miss: 0.4, special: true, price: 900, sound: 'hiyoko', fx: ['#ffe04a', '#ffffff', '#ff8a2b', '#fff6c9'], note: 'まっすぐ転がりやすい。タイミングがずれても、左右のぶれが小さい' },
];
export const CLUB = Object.fromEntries(CLUB_LIST.map((c) => [c.id, c]));
export const PUTT_RANGES = [5, 10, 20, 35, 60]; // パターの目盛り（ヤード）。距離に合うものを自動で選ぶ
