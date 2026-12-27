// クラブ以外の道具。ここに行を足すと、お店に並び、effect() を通って打球に効く
//  power: 飛距離の倍率 / width: ナイスの幅の倍率 / spin: 回転の倍率 / rough: ラフでの負けにくさ / uses: 消耗品の回数
export const GEAR = {
  ball: [{ id: 'std', name: 'ふつうのボール', note: 'くせがない', price: 0 }, { id: 'mochi', name: 'ふわもちボール', note: 'グリーンで止まりやすい', price: 400, spin: 1.3, color: '#ffd0e2' }, { id: 'tobi', name: 'かっとびボール', note: '飛距離+4%、止まりにくい', price: 700, power: 1.04, spin: 0.8, color: '#ffe36b' }],
  glove: [{ id: 'std', name: 'ふつうのグローブ', note: 'くせがない', price: 0 }, { id: 'niku', name: 'にくきゅうグローブ', note: 'タイミングの幅+15%', price: 600, width: 1.15 }],
  shoes: [{ id: 'std', name: 'ふつうのシューズ', note: 'くせがない', price: 0 }, { id: 'funba', name: 'ふんばりシューズ', note: 'ラフで飛距離が落ちにくい', price: 500, rough: 1.5 }], caddie: [], item: [],
};
export function effect(equip = {}) { const e = { power: 1, width: 1, spin: 1, rough: 1 }; for (const k in GEAR) { const g = GEAR[k].find((q) => q.id === equip[k]); if (g) for (const i in e) e[i] *= g[i] ?? 1; } return e; }
export const levelOf = (xp) => { let l = 1, need = 100, left = Math.max(0, Math.floor(xp || 0)); while (left >= need) { left -= need; l++; need = 100 + (l - 1) * 40; } return { level: l, left, need }; };
