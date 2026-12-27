// 髪とスカートの揺れ（ばね骨）。頭や腰の動きに遅れてついてくる
const HAIR = { damp: 0.885, g: 0.0011, wind: 1, lim: [0.85, 0.75] }, CLOTH = { damp: 0.93, g: 0.0019, wind: 1.5, lim: [0.3, 0.3], max: [1.35, 0.9] }; // 布: 自分の勢いで広がるのは lim まで（めくれ上がらない）。脚に押されたときだけ max まで
import * as THREE from 'three';
const n12 = (n) => n.match(/d(\d+)_\d+$/)[1];
export class Springs {
  constructor(tails, find) { // tails: {骨名: 先端の位置(初期姿勢, モデル座標)}
    this.b = []; this.sc = 1; const w = new THREE.Vector3();
    for (const [n, tail] of Object.entries(tails)) {
      const o = find(n); if (!o) continue; o.updateWorldMatrix(true, false);
      const loc = o.worldToLocal(new THREE.Vector3(...tail)), L = loc.length(); const lvl = +n.match(/(\d+)$/)[1];
      this.b.push({ o, axis: loc.clone().normalize(), L, rest: o.quaternion.clone(), side: null, out: null, tail: new THREE.Vector3(...tail), prev: new THREE.Vector3(...tail), lvl, style: n.split('.')[0], set: /^bottom/.test(n) ? CLOTH : HAIR, stiff: /^bottom/.test(n) ? 0.034 : /Side|Wave/.test(n) ? 0.12 : 0.078 });
    }
    for (const s of this.b) if (s.set === CLOTH) { const a = (+n12(s.o.userData.name || s.o.name) / 12) * 2 * Math.PI; s.out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); s.side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)); }
    this.b.sort((a, b) => a.lvl - b.lvl); this.col = []; this.legs = []; this.hip = null;
  }
  reset() { this.hip = null; const v = new THREE.Vector3(); for (const s of this.b) { s.o.quaternion.copy(s.rest); s.o.updateWorldMatrix(true, false); v.copy(s.axis).multiplyScalar(s.L).applyMatrix4(s.o.matrixWorld); s.tail.copy(v); s.prev.copy(v); } }
  step(dt, style, time, wind = 1, hips) {
    dt = Math.min(dt, 1 / 30); if (dt <= 0) return; const h = new THREE.Vector3(), r = new THREE.Vector3(), n = new THREE.Vector3(), pq = new THREE.Quaternion(), q = new THREE.Quaternion(), d = new THREE.Vector3(), iq = new THREE.Quaternion(), m = new THREE.Vector3(), g = new THREE.Vector3();
    const k = dt * 60, mv = new THREE.Vector3(), tw = new THREE.Vector3(), ow = new THREE.Vector3(); if (hips) { if (this.hip) mv.copy(hips).sub(this.hip); (this.hip ??= new THREE.Vector3()).copy(hips); mv.x *= 0.45; mv.z *= 0.45; mv.y *= 0.88; } // 布は腰の動きにほとんどついていき、残りだけ遅れる
    for (const s of this.b) {
      if (s.style !== style) continue; const o = s.o; o.quaternion.copy(s.rest); o.updateWorldMatrix(false, false); o.getWorldPosition(h); o.parent.getWorldQuaternion(pq); q.copy(pq).multiply(s.rest); r.copy(s.axis).applyQuaternion(q); const cl = s.set === CLOTH; if (cl) { s.tail.add(mv); s.prev.add(mv); tw.copy(s.side).applyQuaternion(q); ow.copy(s.out).applyQuaternion(q); }
      n.copy(s.tail).sub(s.prev).multiplyScalar(Math.pow(s.set.damp, k)).add(s.tail);
      n.addScaledVector(r, s.stiff * s.L * this.sc * k * 0.9); const wd = wind * s.set.wind, col = s.set === CLOTH ? this.legs : this.col; n.y -= s.set.g * k; n.x += Math.sin(time * 1.3 + s.lvl) * 0.00022 * wd * k; n.z -= 0.00012 * wd * k * (1 + Math.sin(time * 2.1));
      const cap = (lim) => { d.copy(n).sub(h); if (d.lengthSq() < 1e-10) d.copy(r); d.normalize(); const cs = d.dot(r); if (cs < Math.cos(lim)) d.addScaledVector(r, -cs).normalize().multiplyScalar(Math.sin(lim)).addScaledVector(r, Math.cos(lim)); n.copy(h).addScaledVector(d, s.L * this.sc); };
      const flat = () => n.addScaledVector(tw, -0.7 * d.copy(n).sub(h).dot(tw)); if (cl) { flat(); cap(s.set.lim[s.lvl === 1 ? 0 : 1]); } // となりの布とばらばらに横へ逃げない
      const hit = (n, k) => { for (const c of col) { let R = c.r; d.copy(n).sub(c.p); if (c.a) { const t = THREE.MathUtils.clamp(d.dot(c.d) / c.l2, 0, 1); d.addScaledVector(c.d, -t); if (c.r2) R = c.r + (c.r2 - c.r) * t; } const l = d.length(); if (l < R) { d.normalize(); if (cl) n.addScaledVector(ow, ((R - l) * k) / Math.max(0.4, d.dot(ow))); else n.addScaledVector(d, (R - l) * k); } } };
      if (!cl) { m.copy(h).lerp(n, 0.55); g.copy(m); hit(m, 1); n.addScaledVector(m.sub(g), 1.5); } hit(n, 1); if (cl) for (let i = 0; i < 2; i++) { m.copy(h).lerp(n, 0.5); g.copy(m); hit(m, 1); n.addScaledVector(m.sub(g), 1.7); hit(n, 1); } // 布は、骨のまん中も脚に当てる
      // 曲がりすぎ防止
      cap((s.set.max || s.set.lim)[s.lvl === 1 ? 0 : 1]);
      s.prev.copy(s.tail); s.tail.copy(n);
      q.setFromUnitVectors(r, d).multiply(pq).multiply(s.rest); o.quaternion.copy(iq.copy(pq).invert()).multiply(q); o.updateMatrixWorld(true);
    }
  }
}
