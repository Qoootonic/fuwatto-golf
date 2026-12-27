// クラブ以外の道具。いまは標準品だけ。ここに行を足すと effect() を通って打球に効く（店と装備の画面は後で作る）
//  power: 飛距離の倍率 / width: ナイスの幅の倍率 / spin: 回転の倍率 / rough: ラフでの負けにくさ / uses: 消耗品の回数
export const GEAR = {
  ball: [{ id: 'std', name: 'ふつうのボール', price: 0 }], glove: [{ id: 'std', name: 'ふつうのグローブ', price: 0 }], shoes: [{ id: 'std', name: 'ふつうのシューズ', price: 0 }], caddie: [], item: [],
};
export function effect(equip = {}) { const e = { power: 1, width: 1, spin: 1, rough: 1 }; for (const k in GEAR) { const g = GEAR[k].find((q) => q.id === equip[k]); if (g) for (const i in e) e[i] *= g[i] ?? 1; } return e; }
export const levelOf = (xp) => { let l = 1, need = 100, left = Math.max(0, Math.floor(xp || 0)); while (left >= need) { left -= need; l++; need = 100 + (l - 1) * 40; } return { level: l, left, need }; };
