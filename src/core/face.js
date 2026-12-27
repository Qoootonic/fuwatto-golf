// 顔の描画（目・眉・口・ほお）。単位は mm、原点は顔の中心線とあご先。
import * as THREE from 'three';
import { faceParams } from './looks.js';
const S = 1024, W = 180; // 180mm 四方を 1024px へ
export const FACE_RECT = (chin) => [-W / 2000, chin - 0.012, W / 1000, W / 1000];

const shade = (c, k) => { const q = new THREE.Color(c), h = {}; q.getHSL(h); q.setHSL(h.h, Math.min(1, h.s * (k < 0 ? 1.1 : 1)), Math.max(0, Math.min(1, h.l + k))); return '#' + q.getHexString(); };

export function drawFace(cv, o, ex = 'open') {
  const ty = o.ty || faceParams({ face: 'std' });
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = o.skin || '#ffdcc8'; c.fillRect(0, 0, S, S); // 肌色で塗りつぶしてから描く（輪郭がにごらない）
  const k = S / W; c.setTransform(k, 0, 0, -k, S / 2, S - 12 * k); c.lineCap = 'round'; c.lineJoin = 'round';
  const F = o.gender === 'female', sc = o.headK || 1, eyeY = (F ? 91 : 93) * sc + ty.dy, eyeX = (F ? 40 : 38.5) + ty.dx, ez = F ? 1.2 : 1.24;
  const skc = new THREE.Color(o.skin || '#ffdcc8'), lum = Math.max(skc.r, skc.g, skc.b), hex = (q) => '#' + q.getHexString(), dk = Math.min(1, lum * 1.05); const red = (c1, m) => hex(new THREE.Color(c1).multiplyScalar(0.35 + 0.65 * dk).lerp(skc, m)); // 肌の明るさに合わせて赤みと影を作る
  const skinD = hex(new THREE.Color('#d9777a').multiplyScalar(0.25 + 0.75 * dk).lerp(skc, 0.12)), hl = hex(skc.clone().lerp(new THREE.Color('#ffffff'), 0.25 + 0.6 * dk)), A = (v) => Math.round(Math.min(255, v)).toString(16).padStart(2, '0'), lashC = o.lash || '#2b1d2e';
  const blur = (x, y, rx, ry, col, a) => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, col + a); g.addColorStop(1, col + '00'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore(); };
  // ほお・鼻・影
  for (const s of [1, -1]) { blur(s * 53, 57 * sc, 19, 12, red('#ff6b78', 0.05), A((F ? 120 : 64) * ty.blush)); if (F && ty.blush > 0.8) { c.strokeStyle = red('#f0626e', 0.1) + '88'; c.lineWidth = 0.7; for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo(s * (54 + i * 3.6) - 1, 55.5 * sc); c.lineTo(s * (54 + i * 3.6) + 1, 59 * sc); c.stroke(); } } blur(s * (eyeX + 1), eyeY + 13, 21, 11, skinD, '38'); }
  blur(1.2, 52.5 * sc, 4.5, 2.2, skinD, '90'); blur(-1, 60 * sc, 2.4, 2.6, hl, 'c0');
  if (ty.freckle) for (const s of [1, -1]) for (const [x, y, r] of [[45, 61, 0.75], [50, 64, 0.6], [55, 61.5, 0.8], [60, 63.5, 0.6], [52, 58.5, 0.6]]) { c.fillStyle = skinD + '99'; c.beginPath(); c.arc(s * x + (s > 0 ? 0.8 : 0), y * sc, r, 0, 7); c.fill(); }
  const dot = (x, y, q) => { c.fillStyle = '#5a2f2a'; c.beginPath(); c.arc(x, y * sc, q, 0, 7); c.fill(); }; if (ty.molem) dot(-17, 25, 0.95);
  if (ty.stubble) { const hair = o.brow || lashC; for (const [x, y, a, b2, al] of [[0, 14, 34, 15, '58'], [28, 24, 17, 15, '40'], [-28, 24, 17, 15, '40'], [0, 43, 17, 4.5, '4a']]) blur(x, y * sc, a, b2, hair, al); }
  if (ty.goatee) { c.fillStyle = (o.brow || lashC) + 'e8'; c.beginPath(); c.moveTo(-9, 21 * sc); c.quadraticCurveTo(0, 25 * sc, 9, 21 * sc); c.bezierCurveTo(14, 13 * sc, 8, 1 * sc, 0, -2 * sc); c.bezierCurveTo(-8, 1 * sc, -14, 13 * sc, -9, 21 * sc); c.fill(); }
  if (ty.tape) { c.save(); c.translate(-50, 66 * sc); c.rotate(-0.28); c.fillStyle = '#f3c9a0'; c.beginPath(); c.roundRect(-10, -3.6, 20, 7.2, 3.4); c.fill(); c.fillStyle = '#e2ab7c'; c.fillRect(-4, -3.6, 8, 7.2); c.restore(); }
  if (ty.paint) { c.save(); c.translate(52, 65 * sc); c.rotate(0.2); c.fillStyle = '#ffd23c'; c.strokeStyle = '#ffffff'; c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 2.7 : 6; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.stroke(); c.fill(); c.restore(); }
  if (ty.mole) { c.fillStyle = '#5a2f2a'; c.beginPath(); c.arc(44, 66 * sc, 0.95, 0, 7); c.fill(); }
  if (!F || ty.nose) { c.strokeStyle = skinD + '70'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(3.2, 78); c.quadraticCurveTo(4.4, 68, 4.6, 60); c.stroke(); }

  const closed = ex === 'closed' || ex === 'smile' || ex === 'cry', angry = ex === 'angry', sad = ex === 'sad' || ex === 'cry', half = angry ? 0.8 : ex === 'sad' ? 0.66 : ex === 'half' ? 0.45 : ex === 'focus' ? 0.86 : ex === 'down' ? 0.72 : 1;
  for (const s of [1, -1]) {
    const eyeC = (s > 0 && o.eyeL) || o.eye; if (o.shadow) { blur(s * (eyeX + 2), eyeY + 15 * ty.ey, 24 * ty.ex, 11, o.shadow, '80'); blur(s * (eyeX + 15), eyeY + 6 * ty.ey, 11, 10, o.shadow, '70'); }
    c.save(); c.translate(s * eyeX, eyeY); c.scale(s, 1); c.rotate((ty.tilt * Math.PI) / 180); c.scale(ez * ty.ex, ez * ty.ey);
    // 外側=+x。上まぶた・下まぶたの曲線
    const T = (F ? 18.8 : 14.8) * half * ty.lid, B = F ? -15.8 : -12.4, inX = F ? -17 : -16.5, outX = F ? 18.5 : 18, inY = F ? -4 : -2.5, outY = F ? 1.5 : 1.8;
    const up = (dy = 0, ex2 = 0) => { c.bezierCurveTo(inX + 3.5, T * 0.86 + dy, inX + 12, T * 1.16 + dy, 2, T * 1.09 + dy); c.bezierCurveTo(outX - 7, T * 1.02 + dy, outX - 1.5 + ex2, T * 0.62 + dy, outX + ex2, outY + dy * 0.6); };
    const lowBack = () => { c.bezierCurveTo(outX - 1.5, B * 0.72, outX - 8, B * 1.02, 0, B * 1.02); c.bezierCurveTo(inX + 8, B * 1.0, inX + 2, B * 0.68, inX, inY); };
    if (!closed) {
      c.save(); c.beginPath(); c.moveTo(inX, inY); up(); lowBack(); c.closePath();
      const g0 = c.createLinearGradient(0, T, 0, B); g0.addColorStop(0, '#c9cfe6'); g0.addColorStop(0.42, '#ffffff'); g0.addColorStop(1, '#ffffff'); c.fillStyle = g0; c.fill(); c.clip();
      // 虹彩
      const ix = F ? -0.6 : -0.8, iy = (F ? 0.2 : 0.4) - (ex === 'down' || ex === 'sad' ? 3.2 : 0), rx = ((F ? 12.8 : 10.8) * ty.iris) / Math.pow(ty.ex, 0.8), ry = ((F ? 16 : 13.4) * ty.iris) / Math.pow(ty.ey, 0.8);
      c.save(); c.translate(ix, iy); c.scale(rx, ry);
      c.beginPath(); c.arc(0, 0, 1, 0, 7); const g = c.createLinearGradient(0, 1, 0, -1); g.addColorStop(0, shade(eyeC, -0.34)); g.addColorStop(0.42, shade(eyeC, -0.1)); g.addColorStop(0.72, shade(eyeC, 0.08)); g.addColorStop(1, shade(eyeC, 0.27)); c.fillStyle = g; c.fill();
      c.save(); c.clip();
      for (let i = 0; i < 40; i++) { const a = Math.PI + (i / 39) * Math.PI, l = 0.62 + 0.25 * Math.abs(Math.sin(i * 7.3)); c.strokeStyle = shade(eyeC, 0.33) + '66'; c.lineWidth = 0.035; c.beginPath(); c.moveTo(Math.cos(a) * 0.45, Math.sin(a) * 0.45); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); c.stroke(); }
      const gl = c.createRadialGradient(0, -0.62, 0, 0, -0.62, 0.62); gl.addColorStop(0, shade(eyeC, 0.4) + 'dd'); gl.addColorStop(1, shade(eyeC, 0.35) + '00'); c.fillStyle = gl; c.fillRect(-1, -1.2, 2, 1.2);
      c.restore();
      c.lineWidth = 0.13; c.strokeStyle = shade(eyeC, -0.4); c.beginPath(); c.arc(0, 0, 0.94, 0, 7); c.stroke();
      if (ty.pupil === 'star' || ty.pupil === 'heart') { // 目の中の形（瞳の比率をもどして描く）
        c.save(); c.scale(0.5, 0.5 * (rx * ty.ex) / (ry * ty.ey)); c.fillStyle = '#150e20'; c.beginPath(); c.arc(0, 0, 1.02, 0, 7); c.fill(); c.fillStyle = shade(eyeC, 0.42); c.beginPath();
        if (ty.pupil === 'star') for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 0.42 : 0.98; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } else { c.moveTo(0, -0.82); c.bezierCurveTo(-1.5, 0.15, -0.75, 1.15, 0, 0.42); c.bezierCurveTo(0.75, 1.15, 1.5, 0.15, 0, -0.82); }
        c.closePath(); c.fill(); c.restore();
      } else if (ty.pupil === 'slit') { c.fillStyle = '#120c1c'; c.beginPath(); c.ellipse(0, 0.02, 0.17, 0.62, 0, 0, 7); c.fill(); }
      else if (ty.pupil === 'ring') { c.lineWidth = 0.1; c.strokeStyle = shade(eyeC, 0.4); c.beginPath(); c.arc(0, 0.02, 0.6, 0, 7); c.stroke(); c.fillStyle = '#120c1c'; c.beginPath(); c.arc(0, 0.02, 0.36, 0, 7); c.fill(); }
      else { const pg = c.createRadialGradient(0, 0.02, 0.1, 0, 0.02, 0.46); pg.addColorStop(0, '#120c1c'); pg.addColorStop(0.78, '#160f22'); pg.addColorStop(1, '#160f2200'); c.fillStyle = pg; c.beginPath(); c.arc(0, 0.02, 0.47, 0, 7); c.fill(); }
      if (ty.pupil === 'light') { c.fillStyle = '#ffffffd0'; for (const [x, y, q] of [[0.5, 0.3, 0.13], [-0.55, -0.3, 0.11], [0.1, -0.72, 0.14], [0.62, -0.15, 0.08], [-0.2, 0.7, 0.1]]) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, k2 = i % 2 ? q * 0.35 : q * 1.5; c.lineTo(x + Math.cos(a) * k2, y + Math.sin(a) * k2); } c.closePath(); c.fill(); } }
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
    c.translate(0, F ? 27 : 22.5); c.rotate((ty.bt * Math.PI) / 180); c.scale(ty.bl, ty.bw / Math.max(0.8, ty.ey)); c.translate(0, -(F ? 27 : 22.5) + (1 - ty.ey) * 9);
    const by = (F ? 27 : 22.5) + (ex === 'focus' ? -3 : angry ? -4 : ex === 'smile' || ex === 'happy' ? 2 : 0), tl = ex === 'focus' ? -3.2 : angry ? -8 : sad ? 5.5 : 0; c.fillStyle = o.brow || lashC; c.beginPath();
    if (F) { c.moveTo(-15, by - 1.4 + tl); c.bezierCurveTo(-6, by + 3.4, 6, by + 4.6, 19, by - 1.6); c.bezierCurveTo(7, by + 2.2, -4, by + 0.6, -14.4, by - 3.7 + tl); }
    else { c.moveTo(-17, by - 2 + tl); c.bezierCurveTo(-6, by + 2.6, 8, by + 6.6, 21, by + 0.4); c.bezierCurveTo(9, by + 2.4, -4, by - 2, -16.5, by - 6.4 + tl); }
    c.closePath(); if (ty.bw > 0) c.fill(); c.restore();
  }
  // 口
  const my = 32.5 * sc; c.lineWidth = 1; if (angry || sad) { const m = ex === 'cry' ? 1.75 : 1.45; c.translate(0, my); c.scale(m, m); c.translate(0, -my); } // 怒り・泣きの口は大きく
  if (ex === 'smile' || ex === 'happy') {
    const w = F ? 11.5 : 13; c.beginPath(); c.moveTo(-w, my + 3); c.quadraticCurveTo(0, my - 0.5, w, my + 3); c.bezierCurveTo(w * 0.8, my - 9.5, -w * 0.8, my - 9.5, -w, my + 3); c.closePath(); c.fillStyle = '#9c2f3c'; c.fill(); c.save(); c.clip(); c.fillStyle = '#ff8d8f'; c.beginPath(); c.ellipse(0, my - 8, 7.5, 4.6, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-w, my + 3.4); c.quadraticCurveTo(0, my - 0.2, w, my + 3.4); c.lineTo(w * 0.8, my + 0.2); c.quadraticCurveTo(0, my - 3.6, -w * 0.8, my + 0.2); c.fill(); c.restore();
    c.strokeStyle = '#8d3540'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-w - 1, my + 3.8); c.quadraticCurveTo(0, my - 0.6, w + 1, my + 3.8); c.stroke();
  } else if (angry) { // 歯をくいしばる
    const w = F ? 11 : 13; c.beginPath(); c.moveTo(-w, my - 5); c.quadraticCurveTo(-w * 0.6, my + 4.5, 0, my + 3.4); c.quadraticCurveTo(w * 0.6, my + 4.5, w, my - 5); c.quadraticCurveTo(0, my - 1.5, -w, my - 5); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#8d3540'; c.lineWidth = 1.5; c.stroke(); c.lineWidth = 0.7; c.beginPath(); c.moveTo(-w * 0.82, my - 0.6); c.quadraticCurveTo(0, my + 1.6, w * 0.82, my - 0.6); for (const x of [-0.45, 0, 0.45]) { c.moveTo(w * x, my + 3); c.lineTo(w * x, my - 2.6); } c.stroke();
  } else if (ex === 'cry') { // 大きく開けて泣く
    const w = F ? 10 : 12; c.beginPath(); c.moveTo(-w, my - 7); c.bezierCurveTo(-w * 0.9, my + 6, w * 0.9, my + 6, w, my - 7); c.quadraticCurveTo(w * 0.5, my - 4.5, 0, my - 6.5); c.quadraticCurveTo(-w * 0.5, my - 4.5, -w, my - 7); c.closePath(); c.fillStyle = '#9c2f3c'; c.fill(); c.save(); c.clip(); c.fillStyle = '#ff8d8f'; c.beginPath(); c.ellipse(0, my - 7, 6.5, 4, 0, 0, 7); c.fill(); c.restore(); c.strokeStyle = '#8d3540'; c.lineWidth = 1.2; c.stroke();
  } else if (ex === 'sad') { // への字
    c.strokeStyle = '#8d3540'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(-8.5, my - 4); c.quadraticCurveTo(0, my + 5, 8.5, my - 4); c.stroke();
  } else {
    const lipC = o.lip || '#f0606c', w = (F ? 13.5 : 15.5) * ty.mw, up = (F ? 5.4 : 5) * ty.mouth; // 口角の上がったほほえみ
    if (F) { const l = ty.lip; blur(0, my - 2.8 * l, 8 * l, 3.6 * l, red(lipC, 0.05), o.lip ? 'ff' : 'c8'); blur(0, my + 1.4 * l, 6.6 * l, 2.2 * l, red(lipC, 0.05), o.lip ? 'e0' : '90'); blur(-1.2, my - 2.8 * l, 2.6, 1, hl, 'd0'); } else { blur(0, my - 5.4, 8, 2, skinD, '70'); if (o.lip) { blur(0, my - 2.4, 8, 3, o.lip, 'a0'); blur(0, my + 1, 7, 1.8, o.lip, '80'); } }
    if (ty.ms === 'cat') { c.strokeStyle = '#8d3540'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-10, my + 3.4); c.bezierCurveTo(-9, my - 3, -1.5, my - 3, 0, my + 1.6); c.bezierCurveTo(1.5, my - 3, 9, my - 3, 10, my + 3.4); c.stroke(); return; }
    if (ty.ms === 'open') { c.fillStyle = '#9c2f3c'; c.beginPath(); c.moveTo(-8, my + 2.6); c.quadraticCurveTo(0, my + 0.8, 8, my + 2.6); c.bezierCurveTo(7, my - 7.5, -7, my - 7.5, -8, my + 2.6); c.fill(); c.save(); c.clip(); c.fillStyle = '#ff8d8f'; c.beginPath(); c.ellipse(0, my - 6, 5, 3.2, 0, 0, 7); c.fill(); c.restore(); return; }
    c.fillStyle = '#8d3540'; c.beginPath(); c.moveTo(-w, my + up); c.bezierCurveTo(-w * 0.6, my - 0.6, -w * 0.25, my - 1, 0, my - 0.6); c.bezierCurveTo(w * 0.25, my - 1, w * 0.6, my - 0.6, w, my + up); c.bezierCurveTo(w * 0.62, my - 1.9, w * 0.25, my - 2.3, 0, my - 1.9); c.bezierCurveTo(-w * 0.25, my - 2.3, -w * 0.62, my - 1.9, -w, my + up); c.fill();
    if (ty.ms === 'fang') { c.fillStyle = '#ffffff'; c.strokeStyle = '#8d354080'; c.lineWidth = 0.4; c.beginPath(); c.moveTo(4.6, my - 1); c.lineTo(6.6, my - 5.4); c.lineTo(8.8, my + 0.1); c.closePath(); c.fill(); c.stroke(); }
    for (const s of [1, -1]) blur(s * (w + 0.8), my + up - 0.4, 1.5, 1.5, skinD, '60');
  }
}
const MORE = ['angry', 'sad', 'cry'];
export class Face {
  constructor(opt) { this.opt = opt; this.tex = {}; this.cur = { value: null }; this.list = ['open', 'half', 'closed', 'smile', 'happy', 'focus', 'down']; this.redraw(); }
  redraw(opt) {
    Object.assign(this.opt, opt || {});
    for (const e of MORE) { this.tex[e]?.dispose(); delete this.tex[e]; } // ときどきしか使わない顔は、出すときに描く
    for (const e of this.list) this.draw(e);
  }
  get(e) { if (!this.tex[e] && MORE.includes(e)) this.draw(e); return this.tex[e] || this.tex.open; }
  draw(e) { let t = this.tex[e]; if (!t) { const cv = document.createElement('canvas'); cv.width = cv.height = S; t = this.tex[e] = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; } drawFace(t.image, this.opt, e); t.needsUpdate = true; }
}
