// 喜怒哀楽の記号（怒りマーク・涙・音符など）。キャラのまわりに、いつもカメラを向く小さな絵として出す
import * as THREE from 'three';
const S = 96, tex = {};
const draw = {
  mark(c) { c.strokeStyle = '#e8203c'; c.lineWidth = 11; for (let i = 0; i < 4; i++) { c.save(); c.rotate((i * Math.PI) / 2); c.beginPath(); c.moveTo(10, 38); c.quadraticCurveTo(11, 11, 38, 10); c.stroke(); c.restore(); } },
  tear(c) { c.fillStyle = '#5fc4ff'; c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -38); c.bezierCurveTo(8, -14, 25, 0, 25, 15); c.arc(0, 15, 25, 0, Math.PI); c.bezierCurveTo(-25, 0, -8, -14, 0, -38); c.stroke(); c.fill(); c.fillStyle = '#e4f7ff'; c.beginPath(); c.ellipse(-9, 16, 5, 9, 0.3, 0, 7); c.fill(); },
  note(c) { const g = () => { c.beginPath(); c.ellipse(-20, 25, 13, 10, -0.4, 0, 7); c.ellipse(20, 17, 13, 10, -0.4, 0, 7); c.fill(); c.beginPath(); c.moveTo(-10, 24); c.lineTo(-10, -26); c.lineTo(30, -34); c.lineTo(30, 16); c.stroke(); }; c.lineWidth = 17; c.strokeStyle = '#fff'; c.fillStyle = '#fff'; g(); c.lineWidth = 8; c.strokeStyle = c.fillStyle = '#ff4f86'; g(); },
  heart(c) { c.fillStyle = '#ff5d93'; c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.moveTo(0, 34); c.bezierCurveTo(-54, -4, -30, -42, 0, -16); c.bezierCurveTo(30, -42, 54, -4, 0, 34); c.stroke(); c.fill(); },
  spark(c) { c.fillStyle = '#ffd83a'; c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 11 : 40; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } c.closePath(); c.stroke(); c.fill(); },
  star(c) { c.fillStyle = '#ffd83a'; c.strokeStyle = '#e08a00'; c.lineWidth = 6; c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, r = i % 2 ? 17 : 38; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } c.closePath(); c.stroke(); c.fill(); },
  dust(c) { const g = c.createRadialGradient(0, 0, 4, 0, 0, 42); g.addColorStop(0, '#fff8e6e0'); g.addColorStop(1, '#fff8e600'); c.fillStyle = g; c.fillRect(-48, -48, 96, 96); },
  gloom(c) { for (let i = 0; i < 6; i++) { const x = -38 + i * 15, h = [44, 62, 52, 70, 48, 60][i], g = c.createLinearGradient(0, -42, 0, -42 + h); g.addColorStop(0, '#3a3f9ae0'); g.addColorStop(1, '#3a3f9a00'); c.fillStyle = g; c.fillRect(x, -42, 5, h); } },
}; draw.steam = draw.dust;
const texture = (k) => { if (tex[k]) return tex[k]; const v = document.createElement('canvas'); v.width = v.height = S; const c = v.getContext('2d'); c.translate(S / 2, S / 2); c.lineJoin = c.lineCap = 'round'; draw[k](c); const t = (tex[k] = new THREE.CanvasTexture(v)); t.colorSpace = THREE.SRGBColorSpace; return t; };
const r = (a) => (Math.random() * 2 - 1) * a;
// 出る所(顔・足もと)・速さ・大きさ・寿命・重さ
const KIND = {
  mark: () => ({ at: 'head', p: [Math.random() < 0.5 ? 0.17 : -0.17, 0.2 + r(0.04), 0.06], v: [0, 0.05, 0], s: 0.19, life: 0.75, pop: 1 }), tear: (n) => ({ at: 'head', p: [n % 2 ? 0.06 : -0.06, 0.05, 0.1], v: [(n % 2 ? 1 : -1) * (0.5 + Math.random() * 0.4), 0.8 + Math.random() * 0.5, 0.35], s: 0.085, life: 0.8, g: 4.5 }),
  note: () => ({ at: 'head', p: [r(0.42), r(0.15), r(0.1)], v: [r(0.2), 0.45, 0], s: 0.2, life: 1.2, sway: 1 }), heart: () => ({ at: 'head', p: [r(0.35), 0.1 + r(0.1), 0.05], v: [r(0.15), 0.4, 0], s: 0.16, life: 1.2, sway: 1 }), spark: () => ({ at: 'body', p: [r(0.55), r(0.6), r(0.3)], v: [r(0.3), 0.25, 0], s: 0.18, life: 0.65, pop: 1 }),
  star: (n) => ({ at: 'head', orbit: (n * 2.4) % 6.283, p: [0, 0, 0], v: [0, 0, 0], s: 0.12, life: 1.3 }), dust: () => ({ at: 'foot', p: [r(0.25), 0.03, r(0.2)], v: [r(1), 0.25 + Math.random() * 0.3, r(1)], s: 0.24, life: 0.55, drag: 3 }), steam: (n) => ({ at: 'head', p: [n % 2 ? 0.1 : -0.1, 0.16, 0], v: [n % 2 ? 0.5 : -0.5, 0.4, 0], s: 0.19, life: 0.5, drag: 2 }), gloom: () => ({ at: 'head', stick: 1, p: [0, 0.26, 0.04], v: [0, 0, 0], s: 0.34, life: 9 }),
};
export class MoodFx {
  constructor(root) { this.g = new THREE.Group(); root.add(this.g); this.pool = []; this.live = []; this.n = 0; }
  stop() { for (const q of this.live) q.o.visible = false; this.pool.push(...this.live.map((q) => q.o)); this.live = []; this.acc = []; }
  // list: 出す記号 / t0→t: いま進んだ時刻 / at: { head, body, foot }（root の中での位置） / k: 体の大きさ
  step(dt, list, t0, t, at, k) {
    this.acc ??= []; list?.forEach(([kind, a, b, rate], i) => { if (!rate) { if (t >= a && t0 < a) this.add(kind, at, k, b - a); return; } const d = Math.min(t, b) - Math.max(t0, a); if (d > 0) { if (this.acc[i] === undefined) this.acc[i] = 0.99; this.acc[i] += d * rate; while (this.acc[i] >= 1) { this.acc[i]--; this.add(kind, at, k); } } });
    this.live = this.live.filter((q) => {
      q.t += dt; const u = q.t / q.life; if (u >= 1) { q.o.visible = false; this.pool.push(q.o); return false; } const o = q.o, h = at[q.at];
      if (q.orbit !== undefined) { const a = q.orbit + q.t * 5; o.position.set(h.x + Math.cos(a) * 0.17 * k, h.y + (0.27 + 0.02 * Math.sin(a * 2)) * k, h.z + Math.sin(a) * 0.17 * k); } else if (q.stick) o.position.copy(h).addScaledVector(q.p, k); else { if (q.g) q.v.y -= q.g * dt; if (q.drag) q.v.multiplyScalar(Math.exp(-q.drag * dt)); o.position.addScaledVector(q.v, dt * k); if (q.sway) o.position.x += Math.sin(q.t * 6 + q.sd) * 0.15 * dt; }
      const s = q.s * k * (q.pop ? Math.min(1, u * 6) * (1 + 0.15 * Math.sin(q.t * 18)) : q.drag ? 0.6 + u : Math.min(1, u * 8)); o.scale.setScalar(s); o.material.opacity = Math.min(1, q.t * 8, (1 - u) * (q.stick ? 30 : 3.5)); return true;
    });
  }
  add(kind, at, k, life) { if (this.live.length > 60) return; const o = this.pool.pop() || new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false })), q = { t: 0, sd: Math.random() * 6, ...KIND[kind](this.n++) }; if (life) q.life = life; q.p = new THREE.Vector3(...q.p); q.v = new THREE.Vector3(...q.v); q.o = o; const m = o.material, x = texture(kind); if (m.map !== x) { const f = !m.map; m.map = x; if (f) m.needsUpdate = true; } o.position.copy(at[q.at]).addScaledVector(q.p, k); o.visible = true; o.scale.setScalar(0.001); this.g.add(o); this.live.push(q); }
  dispose() { this.stop(); for (const o of this.pool) o.material.dispose(); this.g.removeFromParent(); }
}
