// 髪の揺れ（ばね骨）。頭の動きに遅れてついてくる
import * as THREE from 'three';
export class Springs {
  constructor(tails, find) { // tails: {骨名: 先端の位置(初期姿勢, モデル座標)}
    this.b = []; this.sc = 1; const w = new THREE.Vector3();
    for (const [n, tail] of Object.entries(tails)) {
      const o = find(n); if (!o) continue; o.updateWorldMatrix(true, false);
      const loc = o.worldToLocal(new THREE.Vector3(...tail)), L = loc.length(); const lvl = +n.match(/(\d+)$/)[1];
      this.b.push({ o, axis: loc.clone().normalize(), L, rest: o.quaternion.clone(), tail: new THREE.Vector3(...tail), prev: new THREE.Vector3(...tail), lvl, style: n.split('.')[0], stiff: /Side|Wave/.test(n) ? 0.12 : 0.078 });
    }
    this.b.sort((a, b) => a.lvl - b.lvl); this.col = [];
  }
  reset() { const v = new THREE.Vector3(); for (const s of this.b) { s.o.quaternion.copy(s.rest); s.o.updateWorldMatrix(true, false); v.copy(s.axis).multiplyScalar(s.L).applyMatrix4(s.o.matrixWorld); s.tail.copy(v); s.prev.copy(v); } }
  step(dt, style, time, wind = 1) {
    dt = Math.min(dt, 1 / 30); if (dt <= 0) return; const h = new THREE.Vector3(), r = new THREE.Vector3(), n = new THREE.Vector3(), pq = new THREE.Quaternion(), q = new THREE.Quaternion(), d = new THREE.Vector3(), iq = new THREE.Quaternion();
    const k = dt * 60;
    for (const s of this.b) {
      if (s.style !== style) continue; const o = s.o; o.quaternion.copy(s.rest); o.updateWorldMatrix(false, false); o.getWorldPosition(h); o.parent.getWorldQuaternion(pq); q.copy(pq).multiply(s.rest); r.copy(s.axis).applyQuaternion(q);
      n.copy(s.tail).sub(s.prev).multiplyScalar(Math.pow(0.885, k)).add(s.tail);
      n.addScaledVector(r, s.stiff * s.L * this.sc * k * 0.9); n.y -= 0.0011 * k; n.x += Math.sin(time * 1.3 + s.lvl) * 0.00022 * wind * k; n.z -= 0.00012 * wind * k * (1 + Math.sin(time * 2.1));
      for (const c of this.col) { d.copy(n).sub(c.p); if (c.a) { const t = THREE.MathUtils.clamp(d.dot(c.d) / c.l2, 0, 1); d.addScaledVector(c.d, -t); } const l = d.length(); if (l < c.r) n.addScaledVector(d.normalize(), c.r - l); }
      d.copy(n).sub(h); if (d.lengthSq() < 1e-10) d.copy(r); d.normalize();
      // 曲がりすぎ防止
      const cs = d.dot(r), lim = Math.cos(s.lvl === 1 ? 0.85 : 0.75); if (cs < lim) { d.addScaledVector(r, -cs).normalize().multiplyScalar(Math.sqrt(1 - lim * lim)).addScaledVector(r, lim); }
      n.copy(h).addScaledVector(d, s.L * this.sc); s.prev.copy(s.tail); s.tail.copy(n);
      q.setFromUnitVectors(r, d).multiply(pq).multiply(s.rest); o.quaternion.copy(iq.copy(pq).invert()).multiply(q); o.updateMatrixWorld(true);
    }
  }
}
