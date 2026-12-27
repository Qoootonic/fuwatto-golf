// 使うと減る道具。1 ラウンドに MAX 個まで。効き目は app.js の useItem と eff
export const ITEM_MAX = 3;
export const ITEMS = [
  { id: 'drink', name: 'パワードリンク', note: 'つぎの1打の飛距離+10%', price: 60, icon: 'drink', on: (a) => !a.putting },
  { id: 'calm', name: '風を止める札', note: 'つぎの1打の間、風が止まる', price: 80, icon: 'fuda', on: (a) => !a.T.putt && Math.hypot(...a.wind) > 0.3 },
  { id: 'gel', name: 'ピタッとジェル', note: 'つぎの1打は、落ちた所の近くで止まる', price: 60, icon: 'gel', on: (a) => !a.putting },
  { id: 'charm', name: 'ナイスまもり', note: 'つぎの1打は、タイミングの幅が2倍', price: 70, icon: 'charm', on: () => true },
  { id: 'guide', name: '道しるべ', note: 'つぎの1打の弾道と、ちょうどよい強さが見える', price: 50, icon: 'guide', on: (a) => a.set.mode !== 'easy' },
  { id: 'redo', name: 'やりなおし券', note: 'ひとつ前の1打を、なかったことにする', price: 150, icon: 'redo', on: (a) => a.log.length > 0 },
];
