// 顔の描画（目・眉・口・ほお）。単位は mm、原点は顔の中心線とあご先。
import * as THREE from 'three';
const S = 1024, W = 180; // 180mm 四方を 1024px へ
export const FACE_RECT = (chin) => [-W / 2000, chin - 0.012, W / 1000, W / 1000];

const shade = (c, k) => { const q = new THREE.Color(c), h = {}; q.getHSL(h); q.setHSL(h.h, Math.min(1, h.s * (k < 0 ? 1.1 : 1)), Math.max(0, Math.min(1, h.l + k))); return '#' + q.getHexString(); };

export function drawFace(cv, o, ex = 'open') {
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = o.skin || '#ffdcc8'; c.fillRect(0, 0, S, S); // 肌色で塗りつぶしてから描く（輪郭がにごらない）
  const k = S / W; c.setTransform(k, 0, 0, -k, S / 2, S - 12 * k); c.lineCap = 'round'; c.lineJoin = 'round';
  const F = o.gender === 'female', sc = o.headK || 1, eyeY = (F ? 91 : 93) * sc, eyeX = F ? 40 : 38.5, ez = F ? 1.2 : 1.24;
  const skinD = o.skinShade || '#d9777a', lashC = o.lash || '#2b1d2e';
  const blur = (x, y, rx, ry, col, a) => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, col + a); g.addColorStop(1, col + '00'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore(); };
  // ほお・鼻・影
  for (const s of [1, -1]) { blur(s * 53, 57 * sc, 19, 12, '#ff6b78', F ? '78' : '40'); if (F) { c.strokeStyle = '#f0626e88'; c.lineWidth = 0.7; for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo(s * (54 + i * 3.6) - 1, 55.5 * sc); c.lineTo(s * (54 + i * 3.6) + 1, 59 * sc); c.stroke(); } } blur(s * (eyeX + 1), eyeY + 13, 21, 11, skinD, '38'); }
  blur(1.2, 52.5 * sc, 4.5, 2.2, skinD, '90'); blur(-1, 60 * sc, 2.4, 2.6, '#ffffff', 'c0');
  if (!F) { c.strokeStyle = skinD + '70'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(3.2, 78); c.quadraticCurveTo(4.4, 68, 4.6, 60); c.stroke(); }

  const closed = ex === 'closed' || ex === 'smile', half = ex === 'half' ? 0.45 : ex === 'focus' ? 0.86 : ex === 'down' ? 0.72 : 1;
  for (const s of [1, -1]) {
    c.save(); c.translate(s * eyeX, eyeY); c.scale(s * ez, ez);
    // 外側=+x。上まぶた・下まぶたの曲線
    const T = (F ? 18.8 : 14.8) * half, B = F ? -15.8 : -12.4, inX = F ? -17 : -16.5, outX = F ? 18.5 : 18, inY = F ? -4 : -2.5, outY = F ? 1.5 : 1.8;
    const up = (dy = 0, ex2 = 0) => { c.bezierCurveTo(inX + 3.5, T * 0.86 + dy, inX + 12, T * 1.16 + dy, 2, T * 1.09 + dy); c.bezierCurveTo(outX - 7, T * 1.02 + dy, outX - 1.5 + ex2, T * 0.62 + dy, outX + ex2, outY + dy * 0.6); };
    const lowBack = () => { c.bezierCurveTo(outX - 1.5, B * 0.72, outX - 8, B * 1.02, 0, B * 1.02); c.bezierCurveTo(inX + 8, B * 1.0, inX + 2, B * 0.68, inX, inY); };
    if (!closed) {
      c.save(); c.beginPath(); c.moveTo(inX, inY); up(); lowBack(); c.closePath();
      const g0 = c.createLinearGradient(0, T, 0, B); g0.addColorStop(0, '#c9cfe6'); g0.addColorStop(0.42, '#ffffff'); g0.addColorStop(1, '#ffffff'); c.fillStyle = g0; c.fill(); c.clip();
      // 虹彩
      const ix = F ? -0.6 : -0.8, iy = (F ? 0.2 : 0.4) - (ex === 'down' ? 3.2 : 0), rx = F ? 12.8 : 10.8, ry = F ? 16 : 13.4;
      c.save(); c.translate(ix, iy); c.scale(rx, ry);
      c.beginPath(); c.arc(0, 0, 1, 0, 7); const g = c.createLinearGradient(0, 1, 0, -1); g.addColorStop(0, shade(o.eye, -0.34)); g.addColorStop(0.42, shade(o.eye, -0.1)); g.addColorStop(0.72, shade(o.eye, 0.08)); g.addColorStop(1, shade(o.eye, 0.27)); c.fillStyle = g; c.fill();
      c.save(); c.clip();
      for (let i = 0; i < 40; i++) { const a = Math.PI + (i / 39) * Math.PI, l = 0.62 + 0.25 * Math.abs(Math.sin(i * 7.3)); c.strokeStyle = shade(o.eye, 0.33) + '66'; c.lineWidth = 0.035; c.beginPath(); c.moveTo(Math.cos(a) * 0.45, Math.sin(a) * 0.45); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); c.stroke(); }
      const gl = c.createRadialGradient(0, -0.62, 0, 0, -0.62, 0.62); gl.addColorStop(0, shade(o.eye, 0.4) + 'dd'); gl.addColorStop(1, shade(o.eye, 0.35) + '00'); c.fillStyle = gl; c.fillRect(-1, -1.2, 2, 1.2);
      c.restore();
      c.lineWidth = 0.13; c.strokeStyle = shade(o.eye, -0.4); c.beginPath(); c.arc(0, 0, 0.94, 0, 7); c.stroke();
      const pg = c.createRadialGradient(0, 0.02, 0.1, 0, 0.02, 0.46); pg.addColorStop(0, '#120c1c'); pg.addColorStop(0.78, '#160f22'); pg.addColorStop(1, '#160f2200'); c.fillStyle = pg; c.beginPath(); c.arc(0, 0.02, 0.47, 0, 7); c.fill();
      c.restore();
      // まぶたの影
      const sh = c.createLinearGradient(0, T * 1.1, 0, T * 0.2); sh.addColorStop(0, '#2a1c4a99'); sh.addColorStop(1, '#2a1c4a00'); c.fillStyle = sh; c.fillRect(-25, T * 0.2, 50, T);
      // ハイライト（左右とも同じ側から光が当たる）
      const e = s; c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(ix - e * rx * 0.36, iy + ry * 0.42 * half, rx * 0.31, ry * 0.25, e * -0.35, 0, 7); c.fill();
      c.beginPath(); c.ellipse(ix + e * rx * 0.42, iy - ry * 0.42, rx * 0.15, ry * 0.12, 0, 0, 7); c.fill(); c.fillStyle = '#ffffff88'; c.beginPath(); c.ellipse(ix + e * rx * 0.1, iy - ry * 0.66, rx * 0.36, ry * 0.1, 0, 0, 7); c.fill();
      c.restore();
      // 上まつげ（太さに強弱）
      c.fillStyle = lashC; c.beginPath(); c.moveTo(inX - 0.6, inY - 0.6); up(F ? 2.5 : 1.7, F ? 2.2 : 0.8);
      if (F) { c.lineTo(outX + 6.2, outY + 5.6); c.quadraticCurveTo(outX + 2.6, outY + 0.8, outX + 0.4, outY - 3.2); c.quadraticCurveTo(outX - 1.2, T * 0.52, outX - 8, T * 0.86); } else { c.lineTo(outX + 2.6, outY + 1.5); c.quadraticCurveTo(outX, outY - 1.5, outX - 1, outY - 1); c.quadraticCurveTo(outX - 2, T * 0.55, outX - 8, T * 0.86); }
      c.bezierCurveTo(3, T * 1.03, inX + 11, T * 0.98, inX + 1.4, inY + 3); c.closePath(); c.fill();
      if (F) { c.beginPath(); c.moveTo(outX - 2.5, T * 0.72); c.quadraticCurveTo(outX + 3, T * 0.86, outX + 5.2, T * 1.02); c.quadraticCurveTo(outX + 1.6, T * 0.62, outX + 0.4, T * 0.4); c.closePath(); c.fill(); }
      // 下まつげ・二重
      c.strokeStyle = lashC + 'd0'; c.lineWidth = F ? 0.95 : 0.8; c.beginPath(); c.moveTo(outX - 0.6, outY - 4); c.bezierCurveTo(outX - 3, B * 0.82, outX - 9, B * 1.04, 1, B * 1.03); c.stroke(); c.strokeStyle = skinD + 'aa'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(1, B * 1.03); c.bezierCurveTo(inX + 8, B, inX + 2.5, B * 0.7, inX + 1, inY); c.stroke();
      c.strokeStyle = shade(skinD, -0.16) + 'c0'; c.lineWidth = 0.85; c.beginPath(); c.moveTo(inX + 5, T * 0.95 + 4); c.bezierCurveTo(inX + 11, T * 1.17 + 4.6, outX - 8, T * 1.12 + 5, outX + 0.5, T * 0.68 + 5); c.stroke();
    } else {
      const u = ex === 'smile' ? 1 : -1, y0 = ex === 'smile' ? -5 : -4; c.strokeStyle = lashC; c.lineWidth = F ? 2.6 : 2.1; c.beginPath(); c.moveTo(inX + 1, y0); c.quadraticCurveTo(0, y0 + u * (F ? 16 : 11), outX, y0 + (u > 0 ? 0 : 1)); c.stroke();
      if (F) { c.lineWidth = 1.6; c.beginPath(); c.moveTo(outX, y0 + 0.5); c.lineTo(outX + 5, y0 + (u > 0 ? 2 : 3)); c.moveTo(outX - 4, y0 + (u > 0 ? 4 : -2.5)); c.lineTo(outX + 2, y0 + (u > 0 ? 8 : -4.5)); c.stroke(); }
    }
    // 眉
    const by = (F ? 27 : 22.5) + (ex === 'focus' ? -3 : ex === 'smile' || ex === 'happy' ? 2 : 0) , tl = ex === 'focus' ? -3.2 : 0; c.fillStyle = o.brow || lashC; c.beginPath();
    if (F) { c.moveTo(-15, by - 1.4 + tl); c.bezierCurveTo(-6, by + 3.4, 6, by + 4.6, 19, by - 1.6); c.bezierCurveTo(7, by + 2.2, -4, by + 0.6, -14.4, by - 3.7 + tl); }
    else { c.moveTo(-17, by - 2 + tl); c.bezierCurveTo(-6, by + 2.6, 8, by + 6.6, 21, by + 0.4); c.bezierCurveTo(9, by + 2.4, -4, by - 2, -16.5, by - 6.4 + tl); }
    c.closePath(); c.fill(); c.restore();
  }
  // 口
  const my = 32.5 * sc; c.lineWidth = 1;
  if (ex === 'smile' || ex === 'happy') {
    const w = F ? 11.5 : 13; c.beginPath(); c.moveTo(-w, my + 3); c.quadraticCurveTo(0, my - 0.5, w, my + 3); c.bezierCurveTo(w * 0.8, my - 9.5, -w * 0.8, my - 9.5, -w, my + 3); c.closePath(); c.fillStyle = '#9c2f3c'; c.fill(); c.save(); c.clip(); c.fillStyle = '#ff8d8f'; c.beginPath(); c.ellipse(0, my - 8, 7.5, 4.6, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-w, my + 3.4); c.quadraticCurveTo(0, my - 0.2, w, my + 3.4); c.lineTo(w * 0.8, my + 0.2); c.quadraticCurveTo(0, my - 3.6, -w * 0.8, my + 0.2); c.fill(); c.restore();
    c.strokeStyle = '#8d3540'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-w - 1, my + 3.8); c.quadraticCurveTo(0, my - 0.6, w + 1, my + 3.8); c.stroke();
  } else {
    const w = F ? 13.5 : 15.5, up = F ? 5.4 : 5; // 口角の上がったほほえみ
    if (F) { blur(0, my - 2.8, 8, 3.6, '#f0606c', 'c8'); blur(0, my + 1.4, 6.6, 2.2, '#e85f6c', '90'); blur(-1.2, my - 2.8, 2.6, 1, '#ffffff', 'd0'); } else blur(0, my - 5.4, 8, 2, skinD, '70');
    c.fillStyle = '#8d3540'; c.beginPath(); c.moveTo(-w, my + up); c.bezierCurveTo(-w * 0.6, my - 0.6, -w * 0.25, my - 1, 0, my - 0.6); c.bezierCurveTo(w * 0.25, my - 1, w * 0.6, my - 0.6, w, my + up); c.bezierCurveTo(w * 0.62, my - 1.9, w * 0.25, my - 2.3, 0, my - 1.9); c.bezierCurveTo(-w * 0.25, my - 2.3, -w * 0.62, my - 1.9, -w, my + up); c.fill();
    for (const s of [1, -1]) blur(s * (w + 0.8), my + up - 0.4, 1.5, 1.5, skinD, '60');
  }
}
export class Face {
  constructor(opt) { this.opt = opt; this.tex = {}; this.cur = { value: null }; this.list = ['open', 'half', 'closed', 'smile', 'happy', 'focus', 'down']; this.redraw(); }
  redraw(opt) {
    Object.assign(this.opt, opt || {});
    for (const e of this.list) { let t = this.tex[e]; if (!t) { const cv = document.createElement('canvas'); cv.width = cv.height = S; t = this.tex[e] = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; } drawFace(t.image, this.opt, e); t.needsUpdate = true; }
  }
}
