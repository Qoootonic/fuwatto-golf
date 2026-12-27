// ゲームパッド。狙う・打つ・メニューの全部を操作できる（標準の並びのもの）
//  左スティック/十字: 狙い（上下でクラブ）  A: 打つ・決定  B: もどる  X: クラブの一覧  Y: 上から見る  LB/RB: クラブ  START: メニュー  右スティック: 打点（上から見ている間は移動）  LT/RT: 拡大と縮小
const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, SEL = 8, ST = 9, UP = 12, DN = 13, LF = 14, RT2 = 15;
const dz = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
export class Pad {
  constructor(app) { this.app = app; this.was = []; this.rep = 0; this.spun = false; }
  get gp() { try { return [...(navigator.getGamepads?.() || [])].find((g) => g?.connected && g.buttons.length >= 10) || null; } catch { return null; } }
  update(dt) {
    const g = this.gp; if (!g) return; const now = g.buttons.map((b) => b.pressed || b.value > 0.5), hit = (i) => now[i] && !this.was[i], off = (i) => !now[i] && this.was[i], a = this.app, [lx, ly, rx, ry] = [0, 1, 2, 3].map((i) => dz(g.axes[i] || 0));
    if (now.some(Boolean) || lx || ly) { if (!this.on) { this.on = true; document.body.classList.add('padon'); addEventListener('pointerdown', () => { this.on = false; document.body.classList.remove('padon'); }, { once: true, capture: true }); } }
    const over = document.querySelector('.over'), btns = over ? [...over.querySelectorAll('button:not(:disabled)')].filter((e) => e.offsetParent || e.getClientRects().length) : [];
    if (btns.length) this.menu(btns, { now, hit, lx, ly, dt }); else this.play({ now, hit, off, lx, ly, rx, ry, dt, a }); this.was = now;
  }
  play({ now, hit, off, lx, ly, rx, ry, dt, a }) {
    const c = a.ctl, st = a.set.style; if (a.phase !== 'aim') { if (hit(A) || hit(B)) a.tap(); if (hit(ST)) a.hud.menu(); return; }
    if (hit(A)) c.down(0, 0); if (c.state === 'pull') { c.move(lx * 60, Math.max(0, ly) * 150, 150); if (off(A)) c.up(); if (hit(B)) c.cancel(); return; } if (off(A) && st === 'hold') c.up(); if (c.active) { if (hit(B)) c.cancel(); return; }
    const s = (a.putting ? 0.2 : 0.5) * dt, t = lx * Math.abs(lx) + (now[RT2] ? 0.35 : 0) - (now[LF] ? 0.35 : 0); if (t) a.turn(t * s * 1.6);
    if (hit(UP) || hit(LB)) a.pick(-1); if (hit(DN) || hit(RB)) a.pick(1); if (hit(Y)) a.view(); if (hit(X)) a.hud.clubs(); if (hit(SEL)) a.hud.items(); if (hit(ST)) a.hud.menu(); if (hit(B) && a.top) a.view(false);
    if (a.top) { if (rx || ry) a.pan(-rx * 420 * dt, -ry * 420 * dt); if (now[LT]) a.zoom(1 + 1.2 * dt); if (now[RT]) a.zoom(1 - 1.2 * dt); } else if (!a.putting) { if (rx || ry) { a.setSpin(rx, -ry); this.spun = true; a.hud.dot(); } else if (this.spun && hit(RT)) { a.setSpin(0, 0); this.spun = false; a.hud.dot(); } }
  }
  menu(L, { now, hit, lx, ly, dt }) {
    let e = L.includes(document.activeElement) ? document.activeElement : null; const x = Math.abs(lx) > 0.5 ? Math.sign(lx) : (now[RT2] ? 1 : 0) - (now[LF] ? 1 : 0), y = Math.abs(ly) > 0.5 ? Math.sign(ly) : (now[DN] ? 1 : 0) - (now[UP] ? 1 : 0); this.rep -= dt; if (!x && !y) this.rep = 0;
    if (!e) { if (x || y || hit(A)) { (L.find((q) => q.matches('.go,.ch.now,[aria-pressed=true]')) || L[0]).focus(); this.rep = 0.35; } if (!hit(B)) return; }
    if ((x || y) && this.rep <= 0) { this.rep = this.held ? 0.14 : 0.34; this.held = true; const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, v = 1e9; for (const q of L) { if (q === e) continue; const k = q.getBoundingClientRect(), dx = k.left + k.width / 2 - cx, dy = k.top + k.height / 2 - cy, f = y ? dy * y : dx * x, s = y ? Math.max(0, Math.abs(dx) - k.width / 2) : Math.abs(dy); if (f < 4) continue; const w = f + s * 2.2; if (w < v) { v = w; best = q; } } if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest' }); } } if (!x && !y) this.held = false;
    if (hit(A)) { e.click(); return; } if (hit(B) || (hit(ST) && this.app.hud.sheet === 'menu')) L.find((q) => /^(もどる|とじる|つづける|終わる)$/.test(q.textContent.trim()))?.click();
  }
}
