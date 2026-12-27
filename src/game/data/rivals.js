// コンピューターのライバル。err: 向きのずれ / pow: 強さのずれ / wind: 風を読む割合 / coin: 勝ったときのコイン（1 ホールあたり）
export const RIVALS = [
  { id: 'mugi', name: 'むぎ', level: 'やさしい', note: 'のんびり屋。たまに林へ', color: '#ffb84a', err: 0.95, pow: 0.16, wind: 0.2, coin: 8 },
  { id: 'sora', name: 'ソラ', level: 'ふつう', note: 'ていねいに刻んでくる', color: '#55b8ff', err: 0.55, pow: 0.085, wind: 0.6, coin: 16 },
  { id: 'rin', name: 'リン', level: 'つよい', note: '風も読む、負けずぎらい', color: '#ff6fa5', err: 0.2, pow: 0.03, wind: 1, coin: 30 },
];
