// 打ち方 3 種。どれも最後に fire(強さ 0..1, ずれ -1..1, ナイスか) を呼ぶ
import { clamp } from '../core/math.js';
export const STYLES = {
  click: { label: '3クリック式', how: '1回目でゲージが動き、2回目で強さ、3回目で左の線に合わせて打つ。パターは2回目で強さを決めて打つ', putt: '1回目でゲージが動き、2回目で強さを決めて打つ' },
  pull: { label: '引っ張り式', how: 'ボールを下へ引いて、はなす。引いた長さが強さ、まっすぐ引くほど正確' },
  hold: { label: '長押し式', how: '押している間ゲージが往復する。はなした所が強さ' },
};
export const ZONE = 0.035; // ナイスになる幅（ゲージの長さに対する片側）
export class Control {
  constructor({ fire, tick }) { this.fire = fire; this.tick = tick; this.style = 'click'; this.width = 1; this.rate = 1; this.two = false; /* パターは 2 回押し */ this.reset(); }
  reset() { this.state = 'idle'; this.g = 0; this.p = null; this.t = 0; this.pull = null; }
  get active() { return this.state !== 'idle'; }
  get zone() { return ZONE * this.width; }
  down(x, y) { // 押した（マウス・指・キー・ゲームパッド）
    if (this.lock?.()) return; // 上から見ている間は打てない
    if (this.style === 'click') {
      if (this.state === 'idle') { this.state = 'up'; this.t = 0; this.tick(); } else if (this.state === 'up' || this.state === 'fall') { if (this.g < 0.04) return this.reset(); if (this.two) return this.end(this.g, 0, false); this.p = this.g; this.state = 'aim'; this.tick(1); } else if (this.state === 'aim') { if (this.g > 0.45) return; this.done(this.g); }
    } else if (this.state === 'idle') { this.state = this.style; this.t = 0; this.pull = { x, y, dx: 0, dy: 0 }; this.tick(); }
  }
  move(x, y, full) { if (this.state !== 'pull') return; this.pull.dx = x - this.pull.x; this.pull.dy = Math.max(0, y - this.pull.y); this.g = clamp(this.pull.dy / full, 0, 1); }
  get tilt() { const q = this.pull; return q && q.dy > 4 ? Math.atan2(q.dx, q.dy) : 0; }
  up() {
    if (this.state === 'pull') { const p = this.g, a = this.tilt; if (p < 0.06) return this.reset(); const z = 0.05 * this.width; this.end(p, Math.abs(a) < z ? 0 : clamp(-(a - Math.sign(a) * z) / 0.42, -1, 1), Math.abs(a) < z); }
    else if (this.state === 'hold') { const p = this.g; if (p < 0.03) return this.reset(); const z = this.zone * 0.6, m = this.mark, hit = p > 1 - z || (m != null && Math.abs(p - m) < z); this.end(p > 1 - z ? 1 : hit ? m : p, 0, hit); }
  }
  cancel() { if (this.state !== 'idle') this.reset(); }
  done(g) { const z = this.zone, e = Math.abs(g) < z ? 0 : clamp(-(g - Math.sign(g) * z) / 0.17, -1, 1); this.end(this.p, e, e === 0); }
  end(p, e, nice) { this.state = 'idle'; this.last = { p, e, nice }; const g = this.g; this.reset(); this.g = g; this.fire(clamp(p, 0.01, 1), e, nice); }
  update(dt) {
    const v = this.rate / 1.25; if (this.state === 'up') { this.g += dt * v; if (this.g >= 1) { this.g = 1; this.state = 'fall'; } } else if (this.state === 'fall') { this.g -= dt * v; if (this.g <= 0) this.reset(); }
    else if (this.state === 'aim') { this.g -= dt * v; if (this.g < -0.14) this.done(-0.14 - this.zone); } else if (this.state === 'hold') { this.t += dt * v * 0.85; const u = this.t % 2; this.g = u < 1 ? u : 2 - u; }
  }
}
