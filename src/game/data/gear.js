// クラブ以外の道具。ここに行を足すと、お店に並び、effect() を通って打球に効く
//  power: 飛距離の倍率 / width: ナイスの幅の倍率 / spin: 回転の倍率 / rough: ラフでの負けにくさ / uses: 消耗品の回数
export const GEAR = {
  // ボールだけのくせ → wind: 風の受けやすさ / hop: 弾み / run: 転がりの止まりやすさ / miss: ずれたときの曲がり / skip: 水の上ではねる回数 / coin: ナイスショットごとのコイン
  //   見た目 → color 地の色 / art 柄（ball.js）/ ink 柄の色
  ball: [
    { id: 'std', name: 'ふつうのボール', note: 'くせがない', price: 0, color: '#ffffff', art: 'line', ink: '#e8506a' },
    { id: 'mochi', name: 'ふわもちボール', note: 'グリーンで止まりやすい', price: 400, hop: 0.75, run: 1.4, color: '#ffd0e2', art: 'face', ink: '#c4577d' },
    { id: 'tobi', name: 'かっとびボール', note: '飛距離+4%、止まりにくい', price: 700, power: 1.04, hop: 1.15, run: 0.8, color: '#ffe36b', art: 'bolt', ink: '#e8602c' },
    { id: 'tetsu', name: 'てっきゅうボール', note: '重くて風に強い。飛距離は-3%', price: 600, power: 0.97, wind: 0.5, color: '#9aa3b5', art: 'band', ink: '#5c6478' },
    { id: 'super', name: 'スーパーボール', note: 'とてもよく弾む', price: 450, hop: 1.7, color: '#7fe0cf', art: 'swirl', ink: '#ff8fc0' },
    { id: 'koro', name: 'ころころボール', note: '落ちてから長く転がる', price: 500, run: 0.5, color: '#8fc4ff', art: 'stripe', ink: '#ffffff' },
    { id: 'petan', name: 'ぺったんボール', note: '弾まず、転がらず、すぐ止まる', price: 800, hop: 0.45, run: 1.7, color: '#a6dd6a', art: 'dots', ink: '#4f9a35' },
    { id: 'sugu', name: 'まっすぐボール', note: 'タイミングがずれても曲がりにくい', price: 750, miss: 0.65, color: '#ffffff', art: 'arrow', ink: '#1f74ff' },
    { id: 'suika', name: 'スイカボール', note: '水の上で1回はねる', price: 850, skip: 1, color: '#4fb35a', art: 'melon', ink: '#1f6b34' },
    { id: 'mogu', name: 'もぐらボール', note: 'ラフで飛距離が落ちにくい', price: 550, rough: 1.5, color: '#b98a62', art: 'face', ink: '#4e3322' },
    { id: 'hoshi', name: 'ながれぼしボール', note: 'タイミングの幅+12%', price: 900, width: 1.12, color: '#2f3f8f', art: 'star', ink: '#ffe36b' },
    { id: 'kogane', name: 'こがねボール', note: 'ナイスショットのたびにコイン3枚', price: 1000, coin: 3, color: '#ffc93c', art: 'coin', ink: '#b87a12' },
  ],
  glove: [{ id: 'std', name: 'ふつうのグローブ', note: 'くせがない', price: 0 }, { id: 'niku', name: 'にくきゅうグローブ', note: 'タイミングの幅+15%', price: 600, width: 1.15 }],
  shoes: [{ id: 'std', name: 'ふつうのシューズ', note: 'くせがない', price: 0 }, { id: 'funba', name: 'ふんばりシューズ', note: 'ラフで飛距離が落ちにくい', price: 500, rough: 1.5 }], caddie: [], item: [],
};
export function effect(equip = {}) { const e = { power: 1, width: 1, spin: 1, rough: 1 }; for (const k in GEAR) { const g = GEAR[k].find((q) => q.id === equip[k]); if (g) for (const i in e) e[i] *= g[i] ?? 1; } e.ball = GEAR.ball.find((q) => q.id === equip?.ball); return e; }
export const levelOf = (xp) => { let l = 1, need = 100, left = Math.max(0, Math.floor(xp || 0)); while (left >= need) { left -= need; l++; need = 100 + (l - 1) * 40; } return { level: l, left, need }; };
