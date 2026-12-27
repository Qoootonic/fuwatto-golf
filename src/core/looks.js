// 顔の部品の一覧。「顔の種類」を土台に、目・眉・口・輪郭などを上書きして組み合わせる
// ex/ey: 目の幅と高さ, tilt: 目じりの上がり(度), iris: 瞳の大きさ, lid: まぶたの開き / bt,bw: 眉の傾きと太さ / mouth: 口角, mw: 口の幅, ms: 口の形, lip: 唇の厚み
export const TYPES = {
  std: {}, gentle: { ey: 0.93, tilt: -8, bt: -2.6, blush: 1.15 }, cat: { ex: 1.03, ey: 0.9, tilt: 10, bt: 2.4, iris: 0.95 }, cool: { ex: 1.04, ey: 0.72, tilt: 6, bt: 1.6, iris: 0.9, blush: 0.3, mouth: 0.35, lip: 0.8 },
  mature: { ex: 0.98, ey: 0.67, tilt: 3, iris: 0.86, blush: 0.5, mouth: 0.6, lip: 1.45, nose: 1, mole: 1 }, lively: { ex: 1.02, ey: 1.0, tilt: 1, bw: 1.45, blush: 1.1, mouth: 1.3, freckle: 1 },
};
export const PARTS = {
  eyes: { label: '目の形', items: {
    round: ['まんまる', { ex: 0.97, ey: 1.04, tilt: 0, iris: 1.05 }], std: ['ぱっちり', { ex: 1, ey: 1, tilt: 0, iris: 1 }], droop: ['たれ目', { ex: 1.02, ey: 0.92, tilt: -11, iris: 1 }], up: ['つり目', { ex: 1.03, ey: 0.88, tilt: 12, iris: 0.94 }],
    long: ['切れ長', { ex: 1.09, ey: 0.62, tilt: 6, iris: 0.86 }], sleepy: ['ねむそう', { ex: 1.02, ey: 0.95, tilt: -4, iris: 0.98, lid: 0.62 }], sharp: ['するどい', { ex: 1.05, ey: 0.72, tilt: 13, iris: 0.82 }], small: ['小さめ', { ex: 0.86, ey: 0.8, tilt: -2, iris: 0.94 }] } },
  pupil: { label: 'ひとみ', items: { std: ['標準', {}], star: ['星', { pupil: 'star' }], heart: ['ハート', { pupil: 'heart' }], slit: ['たて長', { pupil: 'slit' }], ring: ['リング', { pupil: 'ring' }], light: ['きらきら', { pupil: 'light' }] } },
  brows: { label: '眉', items: { std: ['標準', { bt: 0, bw: 1 }], thin: ['細い', { bt: 0, bw: 0.62 }], thick: ['太い', { bt: 0, bw: 1.7 }], down: ['困り眉', { bt: -9, bw: 1 }], up: ['きりっと', { bt: 8, bw: 1.15 }], short: ['短い', { bt: 0, bw: 1.5, bl: 0.55 }], none: ['なし', { bw: 0 }] } },
  mouth: { label: '口', items: { std: ['ほほえみ', { mouth: 1, mw: 1 }], grin: ['にっこり', { mouth: 1.7, mw: 1.12 }], small: ['小さめ', { mouth: 0.8, mw: 0.58 }], flat: ['まっすぐ', { mouth: 0.18, mw: 0.85 }], pout: ['むすっと', { mouth: -0.55, mw: 0.75 }], cat: ['ねこ口', { ms: 'cat' }], fang: ['八重歯', { mouth: 1.4, mw: 1.05, ms: 'fang' }], open: ['あけ口', { ms: 'open' }], full: ['ふっくら', { mouth: 0.8, mw: 0.85, lip: 1.6 }] } },
  jaw: { label: '輪郭', items: { std: ['標準', { jaw: 0, chin: 0, cheek: 0 }], round: ['丸い', { jaw: 0.05, chin: -0.002, cheek: 0.0022 }], sharp: ['シャープ', { jaw: -0.085, chin: 0.003, cheek: -0.0012 }], long: ['面長', { jaw: -0.03, chin: 0.0065, cheek: -0.002 }], short: ['短め', { jaw: 0.01, chin: -0.003, cheek: 0.0012 }], square: ['しっかり', { jaw: 0.085, chin: 0.0015, cheek: -0.001 }] } },
};
export const MARKS = { freckle: 'そばかす', mole: '泣きぼくろ', molem: '口元ぼくろ', nose: '鼻すじ', tape: 'ばんそうこう', paint: '星ペイント', stubble: '無精ひげ', goatee: 'あごひげ' };
export const LIPS = { 自然: null, ピンク: '#ff6f91', レッド: '#d91e3f', コーラル: '#ff7a59', ベリー: '#a12a5e', ベージュ: '#c98672' };
export const SHADOWS = { なし: null, ピンク: '#ff7fa8', ブラウン: '#a8643c', ブルー: '#4a86ff', パープル: '#9a5cf0', ゴールド: '#e8a92c' };
const cl = (v) => Math.max(-1, Math.min(1, +v || 0));
// 選んだものを 1 つの設定にまとめる
export function faceParams(l) {
  const t = { ex: 1, ey: 1, tilt: 0, iris: 1, lid: 1, bt: 0, bw: 1, bl: 1, blush: 1, mouth: 1, mw: 1, lip: 1, jaw: 0, chin: 0, cheek: 0, ...TYPES[l.face], ...JAW[l.face] };
  for (const k in PARTS) Object.assign(t, PARTS[k].items[l.parts?.[k]]?.[1]);
  const s = 1 + cl(l.size) * 0.13; t.ex *= s; t.ey *= s; t.dx = cl(l.gap) * 3.2; t.dy = cl(l.high) * 3.5; if (l.blush != null) t.blush = l.blush;
  if (l.marks) for (const k in MARKS) t[k] = l.marks.includes(k) ? 1 : 0;
  return t;
}
export const JAW = { gentle: { jaw: 0.03, cheek: 0.0012 }, cat: { jaw: -0.05 }, cool: { jaw: -0.07, chin: 0.003, cheek: -0.0012 }, mature: { jaw: -0.045, chin: 0.004, cheek: -0.0018 }, lively: { jaw: 0.02, cheek: 0.0008 } };
export const FACES = { std: 'ぱっちり', gentle: 'やさしい', cat: 'つり目', cool: 'クール', mature: '大人っぽい', lively: '元気' };
