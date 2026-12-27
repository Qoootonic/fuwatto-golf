// クラブの寸法と振り方の対応。L=グリップ端からソールまで(m), lie=ライ角, ballX=ボール位置(飛球方向)
import { SPECIALS } from './specials.js';
export const CLUBS = {
  driver: { label: 'ドライバー', L: 1.05, lie: 50, headZ: 0.045, faceX: 0.012, r: [0.0135, 0.0105], clip: 'full', stance: 0.47, ballX: 0.13, tee: 0.035, power: 1 },
  fuwa: { label: 'ふわふわドライバー', L: 1.05, lie: 50, headZ: 0.036, faceX: 0.004, r: [0.0138, 0.011], clip: 'fuwa', stance: 0.45, ballX: 0.13, tee: 0.04, power: 1 },
  iron: { label: 'アイアン', L: 0.9, lie: 58, headZ: 0.038, faceX: 0.004, r: [0.0132, 0.0102], clip: 'iron', stance: 0.36, ballX: 0.03, tee: 0, power: 0.85 },
  putter: { label: 'パター', L: 0.82, lie: 69, headZ: 0.041, faceX: -0.0015, r: [0.014, 0.0125], clip: 'putt', stance: 0.27, ballX: 0.05, tee: 0, power: 0 },
};
// 特別なクラブは、もとになるクラブの寸法と振り方をそのまま使う
for (const id in SPECIALS) CLUBS[id] = { ...CLUBS[SPECIALS[id].base], base: SPECIALS[id].base, label: SPECIALS[id].label };
