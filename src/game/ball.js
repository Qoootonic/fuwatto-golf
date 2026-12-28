// ボールの柄。球に巻く絵と、お店に並べる小さな絵を、同じ描き方で作る
import * as THREE from 'three';
const W = 256, H = 128;
const face = (g, x, y, ink) => { g.fillStyle = ink; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * 13, y - 4, 4, 6, 0, 0, 7); g.fill(); } g.lineWidth = 3; g.beginPath(); g.arc(x, y + 5, 6, 0.2, 2.94); g.stroke(); g.globalAlpha = 0.45; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * 23, y + 6, 5, 0, 7); g.fill(); } g.globalAlpha = 1; };
const star = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
const ART = {
  line: (g) => { g.fillRect(0, 61, W, 5); },
  face: (g, ink) => { face(g, 64, 64, ink); face(g, 192, 64, ink); },
  bolt: (g) => { for (const x of [64, 192]) { g.beginPath(); for (const [a, b] of [[8, -34], [-18, 6], [-2, 6], [-8, 34], [18, -8], [2, -8]]) g.lineTo(x + a, 64 + b); g.fill(); } },
  band: (g) => { g.fillRect(0, 54, W, 20); for (let x = 16; x < W; x += 32) { g.beginPath(); g.arc(x, 34, 4, 0, 7); g.arc(x, 94, 4, 0, 7); g.fill(); } },
  swirl: (g) => { g.lineWidth = 12; for (const o of [0, 44, 88]) { g.beginPath(); for (let x = -8; x <= W + 8; x += 8) g.lineTo(x, o + 20 + Math.sin((x / W) * Math.PI * 4) * 14); g.stroke(); } },
  stripe: (g) => { for (let x = 0; x < W; x += 32) g.fillRect(x, 0, 14, H); },
  dots: (g) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 32 + (y % 2) * 16 + 8, 20 + y * 30, 8, 0, 7); g.fill(); } },
  arrow: (g) => { g.fillRect(0, 60, W, 8); for (const x of [64, 192]) { g.beginPath(); g.moveTo(x - 12, 42); g.lineTo(x + 18, 64); g.lineTo(x - 12, 86); g.fill(); } },
  melon: (g) => { g.lineWidth = 9; for (let x = 0; x < W; x += 32) { g.beginPath(); for (let y = 0; y <= H; y += 8) g.lineTo(x + 8 + (y % 16 ? 5 : -5), y); g.stroke(); } },
  star: (g) => { for (const [x, y, r] of [[64, 64, 22], [192, 64, 22], [18, 34, 9], [112, 92, 9], [146, 32, 9], [240, 92, 9]]) star(g, x, y, r); },
  coin: (g, ink, base) => { for (const x of [64, 192]) { g.lineWidth = 5; g.beginPath(); g.arc(x, 64, 24, 0, 7); g.stroke(); star(g, x, 64, 15); } void base; },
};
function paint(b) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = b.color || '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = g.strokeStyle = b.ink || '#888888'; ART[b.art]?.(g, b.ink, b.color); return c; }
export function ballMap(b) { const t = new THREE.CanvasTexture(paint(b)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
// お店の絵: 柄を球に見えるように丸く切り、影と光をのせる
export function ballPic(b, s = 112) {
  const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'), r = s / 2 - 5, t = paint(b); g.save(); g.beginPath(); g.arc(s / 2, s / 2, r, 0, 7); g.clip(); // 左右のはしほど細くして、丸みを出す
  for (let x = -r; x < r; x++) { const u = 64 + (Math.asin(x / r) / Math.PI) * 128; g.drawImage(t, u, 0, 1, H, s / 2 + x, s / 2 - r, 1.6, r * 2); } const q = g.createRadialGradient(s * 0.36, s * 0.3, r * 0.1, s / 2, s / 2, r * 1.05); q.addColorStop(0, '#ffffffb0'); q.addColorStop(0.35, '#ffffff18'); q.addColorStop(0.7, '#10204000'); q.addColorStop(1, '#10204070'); g.fillStyle = q; g.fillRect(0, 0, s, s); g.restore(); c.className = 'bpic'; return c;
}
